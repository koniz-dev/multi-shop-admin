// The products of the sample shop. Photos come from Cloudinary's public demo account.
const photo = (name, transform = 'w_1000,h_1000,c_fill') => `https://res.cloudinary.com/demo/image/upload/${transform}/samples/${name}.jpg`;
const closeUp = 'w_1000,h_1000,c_fill,g_center,z_1/w_600,h_600,c_crop,g_center/w_1000,h_1000,c_scale';
const pair = (name) => [photo(name), photo(name, closeUp)];
const banner = (name) => photo(name, 'w_1920,h_1080,c_fill');

export const homeBanner = { label: 'Đồ da, giày và những món nhỏ cho góc nhà', imageUrl: banner('chair-and-coffee-table') };
export const categories = {
  bags: { name: 'Túi & phụ kiện', banner: { label: 'Da thật, càng dùng càng đẹp màu', imageUrl: banner('ecommerce/accessories-bag') } },
  shoes: { name: 'Giày', banner: { label: 'Êm chân từ sáng tới tối', imageUrl: banner('shoe') } },
  home: { name: 'Đồ nhà', banner: { label: 'Cho góc làm việc và phòng khách', imageUrl: banner('cup-on-a-table') } },
};
export const colors = {
  'Nâu da bò': '#9a4a1d', Đen: '#1b1b1b', 'Hồng đất': '#c98f97', Tím: '#6a2f94', Trắng: '#f4f4f2', Xám: '#8b8683', 'Vàng mù tạt': '#dcae1d',
};
export const shoeGuide = photo('ecommerce/shoes', 'w_800');

const bag = 'ecommerce/leather-bag-gray';
const watch = 'ecommerce/analog-classic';
const one = 'Một cỡ';
/** variants: [color, size, price, stock, photos] */
export const products = [
  { category: 'bags', featured: true, name: 'Cặp da công sở Hội An', description: 'Da bò nguyên tấm, khâu tay ở quai và góc.\nNgăn chính vừa laptop 14 inch, thêm hai túi khóa phía trước.', variants: [
    ['Nâu da bò', 'S', 129, 4, [...pair(bag), photo('ecommerce/accessories-bag')]], ['Nâu da bò', 'L', 149, 12, pair(bag)],
    ['Đen', 'L', 149, 0, [photo(bag, 'e_grayscale/w_1000,h_1000,c_fill')]]] },
  { category: 'bags', featured: true, name: 'Đồng hồ chronograph dây da', description: 'Mặt đen 42 mm, dây da vân cá sấu 20 mm.', variants: [['Nâu da bò', one, 189, 7, pair(watch)]] },
  { category: 'shoes', featured: true, name: 'Giày chạy bộ Phố Cổ', description: 'Đế giữa có đệm khí, thân lưới thoáng, phối da lộn.', variants: [
    ['Hồng đất', '38', 95, 3, pair('shoe')], ['Hồng đất', '39', 95, 8, pair('shoe')], ['Hồng đất', '40', 95, 0, [photo('shoe')]],
    ['Tím', '39', 89, 5, [photo('ecommerce/shoes')]], ['Tím', '41', 89, 2, [photo('ecommerce/shoes')]]] },
  { category: 'shoes', name: 'Giày tập nhẹ Sông Hàn', description: 'Nhẹ 210 g mỗi chiếc, đế cao su chống trượt.', variants: [['Tím', '40', 72, 0, [photo('ecommerce/shoes')]]] },
  { category: 'home', featured: true, name: 'Ghế ăn bọc nỉ chân sồi', description: 'Khung gỗ sồi, nệm nỉ tháo giặt được.', variants: [['Xám', one, 118, 9, pair('chair')]] },
  { category: 'home', name: 'Ghế bành thư giãn', description: 'Lưng cao, đệm mút đàn hồi.', variants: [['Vàng mù tạt', one, 340, 2, [photo('chair-and-coffee-table')]]] },
  { category: 'home', featured: true, name: 'Cốc sứ 350 ml', description: 'Men mờ, dùng được trong lò vi sóng.', variants: [['Trắng', one, 14.5, 40, [photo('cup-on-a-table')]]] },
  { category: 'home', name: 'Bộ pha cà phê thủ công', description: 'Bình thủy tinh 600 ml và ấm cổ ngỗng.', variants: [['Đen', one, 64, 6, []]] },
];
