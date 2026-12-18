import { expect, type Locator, type Page } from '@playwright/test';

export type SortOption = 'az' | 'za' | 'lohi' | 'hilo';

export class InventoryPage {
  private readonly page: Page;
  private readonly pageTitle: Locator;
  private readonly cartLink: Locator;
  private readonly cartBadge: Locator;
  private readonly sortSelect: Locator;
  private readonly itemPrices: Locator;
  private readonly itemNames: Locator;
  private readonly menuButton: Locator;
  private readonly logoutLink: Locator;

  constructor(page: Page) {
    this.page = page;
    this.pageTitle = page.getByTestId('title');
    this.cartLink = page.getByTestId('shopping-cart-link');
    this.cartBadge = page.getByTestId('shopping-cart-badge');
    this.sortSelect = page.getByTestId('product-sort-container');
    this.itemPrices = page.getByTestId('inventory-item-price');
    this.itemNames = page.getByTestId('inventory-item-name');
    this.menuButton = page.getByRole('button', { name: 'Open Menu' });
    this.logoutLink = page.getByTestId('logout-sidebar-link');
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

  async removeItemFromCart(productSlug: string): Promise<void> {
    const removeButton = this.page.getByTestId(`remove-${productSlug}`);
    await expect(removeButton).toBeVisible();
    await removeButton.click();
  }

  async sortBy(option: SortOption): Promise<void> {
    await this.sortSelect.selectOption(option);
  }

  async getVisibleItemPrices(): Promise<number[]> {
    const rawPrices = await this.itemPrices.allTextContents();
    return rawPrices.map((text) => Number.parseFloat(text.replace(/[^0-9.]/g, '')));
  }

  async getVisibleItemNames(): Promise<string[]> {
    return this.itemNames.allTextContents();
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

  async logout(): Promise<void> {
    await this.menuButton.click();
    await expect(this.logoutLink).toBeVisible();
    await this.logoutLink.click();
  }
}
