// "Rattan House", the English version of the sample shop. Prices, stock and photos come from catalog.mjs.
import * as base from './catalog.mjs';

export { photos } from './catalog.mjs';

export const shop = {
  name: 'Rattan House', workspace: 'Rattan House Handmade', slug: 'rattan-house', sku: 'RH', locale: 'en',
  welcomeCode: 'WELCOME10', summerCode: 'SUMMER26', carriers: [['UPS', '1Z'], ['FedEx', 'FX']],
};
const codes = { CHAOBAN10: 'WELCOME10', QUATET15: 'NEWYEAR15', HE2026: 'SUMMER26' };
export const discounts = base.discounts.map((discount) => ({ ...discount, code: codes[discount.code] }));

export const homeBanner = { ...base.homeBanner, label: 'Handmade pieces for a warm home' };
const categoryText = {
  leather: ['Leather', 'Real leather that ages beautifully'],
  ceramic: ['Ceramics', 'Handmade pottery, no two glazes alike'],
  wicker: ['Wicker & candles', 'Rattan, water hyacinth and a soft scent'],
  home: ['Lamps & furniture', 'Warm light for small rooms'],
};
export const categories = Object.fromEntries(Object.entries(base.categories)
  .map(([key, value]) => [key, { ...value, name: categoryText[key][0], label: categoryText[key][1] }]));

export const colorNames = {
  Nâu: 'Brown', 'Nâu vàng': 'Tan', Be: 'Beige', Đen: 'Black', 'Xanh men': 'Celadon', 'Nâu men': 'Umber glaze', 'Xám than': 'Charcoal', 'Mây mộc': 'Natural rattan', Trắng: 'White',
};
export const sizeNames = { 'Một cỡ': 'One size', Nhỏ: 'Small', Vừa: 'Medium', Lớn: 'Large' };
export const colors = Object.fromEntries(Object.entries(base.colors).map(([name, value]) => [colorNames[name], value]));

export const productText = {
  messenger: ['Waxed Leather Messenger Bag', '2 mm waxed cowhide, hand-stitched at the handle and corners.\nPadded main compartment for a laptop and two buckled front pockets.\nSmall scratches fade when rubbed with a soft cloth.'],
  briefcase: ['Vegetable-Tanned Briefcase', 'Vegetable-tanned leather that darkens over time.\nTop handle and a removable shoulder strap.'],
  satchel: ['Waxed Suede Shoulder Bag', 'Soft shape, brass clasp and an adjustable strap.\nFits an A5 notebook, a 500 ml bottle and a light jacket.'],
  clutch: ['Embossed Leather Clutch', 'Hand-embossed pattern on natural cowhide.\nFour card slots and one note pocket.'],
  wallet: ['Bifold Leather Wallet', 'Six card slots, 11 mm thin when folded.\nEdges finished with three coats of wax.'],
  mug: ['Celadon Stoneware Mug, 300 ml', 'Wheel-thrown, with a matte celadon glaze and a bare clay foot.\nMicrowave safe.'],
  bowl: ['Umber Glazed Bowl', 'Brown ash glaze that runs naturally at the rim.\nSmall is 16 cm, Large is 22 cm.'],
  tallMug: ['Tall Charcoal Mug', 'Holds 350 ml. Thick walls keep drinks warm longer.'],
  basket: ['Rattan Market Basket', 'Handwoven rattan with a double-wrapped handle.\nSmall is 28 cm, Medium 34 cm, Large 40 cm.'],
  flowerBasket: ['Rattan Flower Basket', '30 cm wide opening for dried or cut flowers.\nThe flowers in the photo are not included.'],
  hyacinth: ['Round Water Hyacinth Basket', 'Sun-dried water hyacinth woven around a steel frame.\nFor blankets, toys or as a plant pot cover.'],
  candle: ['White Tea Soy Candle', '200 g glass jar, burns for about 40 hours.\nCotton wick, very little smoke.'],
  chair: ['Dark Oak Dining Chair', 'Solid oak with a curved back.\n80 cm tall, 45 cm seat height, holds 120 kg.'],
  cushion: ['Linen Cushion, 45 × 45 cm', 'Soft washed linen cover with a hidden zip.\nCushion insert included.'],
  woodLamp: ['Turned Wood Table Lamp', 'Hand-turned wooden base with an open-weave jute shade.\nE27 socket, 2700K bulb included.'],
  deskLamp: ['Adjustable Desk Lamp', 'Powder-coated steel with three joints.\nClamp fits desktops up to 5 cm thick.'],
  ceramicLamp: ['Ceramic Bedside Lamp', 'White glazed ceramic base with a fabric shade.\n48 cm tall.'],
};
export const products = base.products.map((product) => ({
  ...product, name: productText[product.key][0], description: productText[product.key][1],
  variants: product.variants.map(([color, size, ...rest]) => [colorNames[color], sizeNames[size] ?? size, ...rest]),
}));
export const draftProduct = { ...base.draftProduct, name: 'Leather Camera Strap', description: 'New design, waiting for photos.' };

// Made-up buyers. example.com never receives mail, and 555-0100 to 555-0199 are reserved for fiction.
export const buyers = [
  ['Emma Carter', '18 Maple St, Portland, OR 97205', 503], ['Daniel Reyes', '402 Mission Ave, San Diego, CA 92103', 619],
  ['Olivia Bennett', '77 Beacon Rd, Boston, MA 02116', 617], ['Marcus Hill', '9 Peachtree Ln, Atlanta, GA 30308', 404],
  ['Sofia Marino', '231 Union St, Brooklyn, NY 11231', 718], ['James Whitaker', '56 Lakeview Dr, Madison, WI 53703', 608],
  ['Priya Nair', '1204 Cedar Ct, Austin, TX 78702', 512], ['Hannah Lindqvist', '15 Harbor Way, Seattle, WA 98101', 206],
  ['Noah Feldman', '88 Walnut St, Philadelphia, PA 19106', 215], ['Grace Kim', '340 Wilshire Pl, Los Angeles, CA 90005', 213],
  ['Lucas Moreau', '27 Royal Ct, New Orleans, LA 70130', 504], ['Amelia Stone', '63 Pearl St, Boulder, CO 80302', 303],
  ['Ethan Brooks', '510 High St, Columbus, OH 43215', 614], ['Chloe Nguyen', '19 Alder St, San Jose, CA 95112', 408],
  ['Isaac Turner', '142 Main St, Nashville, TN 37201', 615], ['Maya Patel', '8 Orchard Ln, Ann Arbor, MI 48104', 734],
  ['Benjamin Ortiz', '275 Canyon Rd, Santa Fe, NM 87501', 505], ['Lily Donovan', '31 Bay St, Savannah, GA 31401', 912],
  ['Owen Gallagher', '96 State St, Chicago, IL 60601', 312], ['Zoe Fischer', '44 Congress St, Portland, ME 04101', 207],
].map(([name, address, area], n) => ({ name, email: `${name.toLowerCase().replace(' ', '.')}@example.com`, address, phone: `+1${area}55501${String(n * 4 + 11).padStart(2, '0')}` }));
