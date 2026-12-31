/** Fills Stripe's hosted page with its documented sandbox card. */
export async function payWithTestCard(page, email, card = '4242424242424242') {
  await page.waitForURL(/checkout\.stripe\.com/);
  const form = page.frameLocator('iframe[src*="elements-inner-habanero"]').first();
  const field = (id) => form.locator('input:visible').and(form.locator(`[id*="${id}"]`)).first();
  await field('emailInput').fill(email, { timeout: 30_000 });
  await field('phoneInput').fill('0912345678');
  await form.getByText(/^(Card|Thẻ)$/).first().click();
  await field('numberInput').fill(card);
  await field('expiryInput').fill('1234');
  await field('cvcInput').fill('123');
  await field('billingAddress-nameInput').fill('Nguyễn Thu Hà');
  await field('addressLine1Input').fill('48 Trần Phú');
  await field('addressLine2Input').fill('Quận Hải Châu');
  await field('localityInput').fill('Đà Nẵng');
  const province = form.locator('select[id*="administrativeAreaInput"]').first();
  if (await province.count()) {
    const value = await province.locator('option').evaluateAll((options) => options.find((option) => /Đà Nẵng|Da Nang/i.test(option.textContent))?.value);
    if (value) await province.selectOption(value);
  }
  const postcode = field('postalCodeInput');
  if (await postcode.count()) await postcode.fill('550000');
  /** Pays. Give a card number to change it first. */
  return async (another) => {
    if (another) await field('numberInput').fill(another);
    // By keyboard: the button can sit below the visible part of Stripe's frame.
    await form.locator('[data-testid="payment-form-submit-button"]').first().press('Enter');
  };
}
