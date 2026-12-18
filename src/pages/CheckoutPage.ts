import { expect, type Locator, type Page } from '@playwright/test';

export interface ShippingDetails {
  firstName: string;
  lastName: string;
  postalCode: string;
}

export interface OrderTotals {
  subtotal: number;
  tax: number;
  total: number;
}

export class CheckoutPage {
  private readonly page: Page;
  private readonly checkoutButton: Locator;
  private readonly firstNameInput: Locator;
  private readonly lastNameInput: Locator;
  private readonly postalCodeInput: Locator;
  private readonly continueButton: Locator;
  private readonly finishButton: Locator;
  private readonly completeHeader: Locator;
  private readonly errorBanner: Locator;
  private readonly subtotalLabel: Locator;
  private readonly taxLabel: Locator;
  private readonly summaryTotal: Locator;

  constructor(page: Page) {
    this.page = page;
    this.checkoutButton = page.getByRole('button', { name: 'Checkout' });
    this.firstNameInput = page.getByPlaceholder('First Name');
    this.lastNameInput = page.getByPlaceholder('Last Name');
    this.postalCodeInput = page.getByPlaceholder('Zip/Postal Code');
    this.continueButton = page.getByRole('button', { name: 'Continue' });
    this.finishButton = page.getByRole('button', { name: 'Finish' });
    this.completeHeader = page.getByTestId('complete-header');
    this.errorBanner = page.getByTestId('error');
    this.subtotalLabel = page.getByTestId('subtotal-label');
    this.taxLabel = page.getByTestId('tax-label');
    this.summaryTotal = page.getByTestId('total-label');
  }

  async expectCartItemVisible(itemName: string): Promise<void> {
    await expect(this.page.getByText(itemName, { exact: true })).toBeVisible();
  }

  async proceedToCheckout(): Promise<void> {
    await this.checkoutButton.click();
    await expect(this.page).toHaveURL(/checkout-step-one\.html/);
  }

  async fillShippingDetails(details: ShippingDetails): Promise<void> {
    await this.firstNameInput.fill(details.firstName);
    await this.lastNameInput.fill(details.lastName);
    await this.postalCodeInput.fill(details.postalCode);
  }

  async continueToOverview(): Promise<void> {
    await this.continueButton.click();
  }

  async expectOverviewVisible(itemName: string): Promise<void> {
    await expect(this.page).toHaveURL(/checkout-step-two\.html/);
    await expect(this.page.getByText(itemName, { exact: true })).toBeVisible();
    await expect(this.summaryTotal).toContainText('Total:');
  }

  async getOrderTotals(): Promise<OrderTotals> {
    const parseAmount = (raw: string | null): number => {
      const match = (raw ?? '').match(/([0-9]+\.[0-9]{2})/);
      return match ? Number.parseFloat(match[1]) : Number.NaN;
    };

    const [subtotalText, taxText, totalText] = await Promise.all([
      this.subtotalLabel.textContent(),
      this.taxLabel.textContent(),
      this.summaryTotal.textContent(),
    ]);

    return {
      subtotal: parseAmount(subtotalText),
      tax: parseAmount(taxText),
      total: parseAmount(totalText),
    };
  }

  async finishOrder(): Promise<void> {
    await this.finishButton.click();
  }

  async expectOrderCompleted(): Promise<void> {
    await expect(this.page).toHaveURL(/checkout-complete\.html/);
    await expect(this.completeHeader).toHaveText('Thank you for your order!');
  }

  async expectCheckoutError(expectedMessage: string): Promise<void> {
    await expect(this.page).toHaveURL(/checkout-step-one\.html/);
    await expect(this.errorBanner).toBeVisible();
    await expect(this.errorBanner).toContainText(expectedMessage);
  }
}
