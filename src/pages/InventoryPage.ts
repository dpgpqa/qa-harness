import { expect, type Locator, type Page } from '@playwright/test';

export class InventoryPage {
  private readonly page: Page;
  private readonly pageTitle: Locator;
  private readonly cartLink: Locator;
  private readonly cartBadge: Locator;

  constructor(page: Page) {
    this.page = page;
    this.pageTitle = page.getByTestId('title');
    this.cartLink = page.getByTestId('shopping-cart-link');
    this.cartBadge = page.getByTestId('shopping-cart-badge');
  }

  async expectLoaded(): Promise<void> {
    await expect(this.page).toHaveURL(/inventory\.html/);
    await expect(this.pageTitle).toHaveText('Products');
  }

  async addItemToCart(productSlug: string): Promise<void> {
    const addButton = this.page.getByTestId(`add-to-cart-${productSlug}`);
    await expect(addButton).toBeVisible();
    await addButton.click();
  }

  async expectCartCount(expectedCount: number): Promise<void> {
    await expect(this.cartBadge).toHaveText(String(expectedCount));
  }

  async expectCartEmpty(): Promise<void> {
    await expect(this.cartBadge).toBeHidden();
  }

  async openCart(): Promise<void> {
    await this.cartLink.click();
    await expect(this.page).toHaveURL(/cart\.html/);
  }
}
