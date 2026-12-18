import { expect, test } from '../src/fixtures/base.fixture.js';

/**
 * Deterministic Seed Test:
 * Serves as the authenticated baseline for Playwright MCP agents (Planner / Healer)
 * so exploration always begins on a healthy, authenticated /inventory.html session.
 */
test('seed: authenticates and lands on inventory catalog @seed', async ({
  healthClient,
  authenticatedPage,
  inventoryPage,
}) => {
  await healthClient.assertHealthy();
  await inventoryPage.expectLoaded();
  await expect(authenticatedPage).toHaveURL(/inventory\.html/);
});
