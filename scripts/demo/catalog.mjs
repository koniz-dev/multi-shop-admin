// "Nhà Mây", a made-up shop for demos. Photos are CC0, see docs/uat/PHOTOS.md.
import { readFileSync } from 'node:fs';

export const photos = JSON.parse(readFileSync(new URL('./photos.json', import.meta.url)));

export const shop = { name: 'Nhà Mây', workspace: 'Nhà Mây Handmade', slug: 'nha-may', sku: 'NM', locale: 'vi', welcomeCode: 'CHAOBAN10', summerCode: 'HE2026', carriers: [['GHN', 'GHN'], ['Viettel Post', 'VTP']] };
export const homeBanner = { label: 'Đồ thủ công cho ngôi nhà ấm', imageUrl: photos['banner-nha-may'] };
export const categories = {
  leather: { name: 'Đồ da', label: 'Da thật, càng dùng càng đẹp màu', imageUrl: photos['banner-do-da'] },
  ceramic: { name: 'Gốm sứ', label: 'Gốm nung thủ công, mỗi chiếc một vân men', imageUrl: photos['banner-gom'] },
  wicker: { name: 'Mây tre & nến', label: 'Mây, lục bình và hương thơm trong nhà', imageUrl: photos['banner-may-tre'] },
  home: { name: 'Đèn & nội thất', label: 'Ánh đèn vàng cho căn phòng nhỏ', imageUrl: photos['banner-noi-that'] },
};
export const colors = {
  Nâu: '#8a4b2a', 'Nâu vàng': '#c9803c', Be: '#cdb79a', Đen: '#1d1b1a', 'Xanh men': '#a9bdb8', 'Nâu men': '#4a3420', 'Xám than': '#55514c', 'Mây mộc': '#c98a52', Trắng: '#f2efe9',
};

const one = 'Một cỡ';
/** variants: [color, size, price, stock]. weight: how often it sells. */
export const products = [
  { key: 'messenger', category: 'leather', featured: true, weight: 6, photos: ['tui-deo-cheo-1', 'tui-deo-cheo-2'], name: 'Túi đeo chéo da bò sáp', variants: [['Nâu', '13 inch', 129, 6], ['Nâu', '15 inch', 149, 4]],
    description: 'Da bò sáp dày 2 mm, khâu tay ở quai và góc túi.\nNgăn chính có đệm cho laptop, hai ngăn khóa phía trước.\nVết xước nhỏ mờ dần khi lau bằng vải mềm.' },
  { key: 'briefcase', category: 'leather', weight: 3, photos: ['cap-cong-so-1', 'cap-cong-so-2'], name: 'Cặp công sở da thuộc thảo mộc', variants: [['Nâu vàng', '13 inch', 139, 5], ['Nâu vàng', '15 inch', 159, 0]],
    description: 'Da thuộc thảo mộc, màu sẫm dần theo thời gian.\nCó quai xách và dây đeo tháo rời.' },
  { key: 'satchel', category: 'leather', weight: 3, photos: ['tui-da-sap-1', 'tui-da-sap-2'], name: 'Túi đeo vai da lộn sáp', variants: [['Nâu', one, 118, 8]],
    description: 'Dáng mềm, khóa gài đồng, dây đeo chỉnh được.\nVừa sổ A5, bình nước 500 ml và một chiếc áo mỏng.' },
  { key: 'clutch', category: 'leather', weight: 4, photos: ['vi-cam-tay-1'], name: 'Ví cầm tay da dập vân', variants: [['Be', one, 42, 14]],
    description: 'Hoa văn dập tay trên da bò mộc.\nBốn ngăn thẻ, một ngăn tiền giấy.' },
  { key: 'wallet', category: 'leather', weight: 7, photos: ['vi-gap-1'], name: 'Ví gấp đôi da bò', variants: [['Đen', one, 36, 22], ['Nâu', one, 36, 3]],
    description: 'Sáu ngăn thẻ, mỏng 11 mm khi gập.\nCạnh ví đánh sáp ba lớp.' },
  { key: 'mug', category: 'ceramic', featured: true, weight: 10, photos: ['coc-men-xanh-1', 'coc-men-xanh-2'], name: 'Cốc gốm men xanh 300 ml', variants: [['Xanh men', one, 18, 46]],
    description: 'Xoay tay, men xanh ngọc phủ mờ, chân cốc để mộc.\nDùng được trong lò vi sóng.' },
  { key: 'bowl', category: 'ceramic', featured: true, weight: 6, photos: ['to-men-nau-1', 'to-men-nau-2'], name: 'Tô gốm men nâu', variants: [['Nâu men', 'Nhỏ', 28, 17], ['Nâu men', 'Lớn', 38, 9]],
    description: 'Men tro nâu chảy tự nhiên ở miệng tô.\nCỡ Nhỏ 16 cm, cỡ Lớn 22 cm.' },
  { key: 'tallMug', category: 'ceramic', weight: 5, photos: ['coc-than-1'], name: 'Cốc sứ dáng cao màu than', variants: [['Xám than', one, 16, 31]],
    description: 'Dung tích 350 ml, thành dày giữ nóng lâu.' },
  { key: 'basket', category: 'wicker', featured: true, weight: 7, photos: ['gio-di-cho-1', 'gio-di-cho-2'], name: 'Giỏ mây đi chợ có quai', variants: [['Mây mộc', 'Nhỏ', 22, 12], ['Mây mộc', 'Vừa', 29, 7], ['Mây mộc', 'Lớn', 36, 2]],
    description: 'Mây đan tay, quai quấn hai lớp.\nCỡ Nhỏ 28 cm, Vừa 34 cm, Lớn 40 cm.' },
  { key: 'flowerBasket', category: 'wicker', weight: 4, photos: ['gio-hoa-1'], name: 'Giỏ mây cắm hoa', variants: [['Mây mộc', one, 32, 10]],
    description: 'Miệng rộng 30 cm, dùng cho hoa khô hoặc hoa cắt cành.\nHoa trong ảnh không đi kèm.' },
  { key: 'hyacinth', category: 'wicker', weight: 5, photos: ['gio-luc-binh-1'], name: 'Giỏ lục bình đan tròn', variants: [['Be', 'Vừa', 27, 15], ['Be', 'Lớn', 34, 0]],
    description: 'Sợi lục bình phơi khô, đan quanh khung thép.\nĐựng chăn, đồ chơi hoặc làm vỏ chậu cây.' },
  { key: 'candle', category: 'wicker', weight: 8, photos: ['nen-1'], name: 'Nến đậu nành hương trà trắng', variants: [['Trắng', one, 19, 38]],
    description: 'Hũ thủy tinh 200 g, cháy khoảng 40 giờ.\nBấc cotton, ít khói.' },
  { key: 'chair', category: 'home', featured: true, weight: 2, photos: ['ghe-go-1', 'ghe-go-2'], name: 'Ghế ăn gỗ sồi sẫm màu', variants: [['Nâu', one, 168, 6]],
    description: 'Gỗ sồi nguyên khối, lưng ghế uốn cong.\nCao 80 cm, mặt ngồi 45 cm, chịu tải 120 kg.' },
  { key: 'cushion', category: 'home', weight: 6, photos: ['goi-lanh-1'], name: 'Gối tựa vải lanh 45 × 45', variants: [['Be', one, 34, 19]],
    description: 'Vỏ lanh giặt mềm, khóa kéo giấu.\nRuột gối bông gòn đi kèm.' },
  { key: 'woodLamp', category: 'home', featured: true, weight: 4, photos: ['den-go-1', 'den-go-2'], name: 'Đèn bàn chân gỗ tiện', variants: [['Nâu', one, 64, 8]],
    description: 'Chân gỗ tiện tay, chao vải đay dệt thưa.\nĐui E27, bóng 2700K đi kèm.' },
  { key: 'deskLamp', category: 'home', weight: 3, photos: ['den-ban-lam-viec-1'], name: 'Đèn làm việc tay xoay', variants: [['Đen', one, 58, 11]],
    description: 'Thân thép sơn tĩnh điện, xoay được ba khớp.\nCó đế kẹp bàn dày tới 5 cm.' },
  { key: 'ceramicLamp', category: 'home', weight: 3, photos: ['den-gom-1'], name: 'Đèn ngủ thân gốm', variants: [['Trắng', one, 72, 4]],
    description: 'Thân gốm tráng men trắng, chao vải.\nCao 48 cm.' },
];

export const draftProduct = { category: 'leather', name: 'Dây đeo máy ảnh da bò', description: 'Mẫu mới, đang chờ chụp ảnh.' };
export const discounts = [
  { code: 'CHAOBAN10', kind: 'PERCENT', value: 10 },
  { code: 'QUATET15', kind: 'AMOUNT', value: 1500, minSubtotal: 10000, maxUses: 200, days: 47 },
  { code: 'HE2026', kind: 'PERCENT', value: 15, days: -120 },
];

// Made-up buyers. example.com never receives mail, and numbers starting with 095 are not assigned to anyone.
export const buyers = [
  ['Nguyễn Thu Hà', 'thuha.nguyen', '7 Hàng Bông, Hoàn Kiếm, Hà Nội'], ['Trần Quốc Bảo', 'quocbao.tran', '48 Trần Phú, Hải Châu, Đà Nẵng'],
  ['Lê Minh Châu', 'minhchau.le', '112 Nguyễn Huệ, Quận 1, TP. Hồ Chí Minh'], ['Phạm Hoàng Long', 'hoanglong.pham', '31 Lê Lợi, Thuận Hóa, Huế'],
  ['Vũ Ngọc Anh', 'ngocanh.vu', '25 Láng Hạ, Đống Đa, Hà Nội'], ['Đặng Gia Huy', 'giahuy.dang', '206 Cách Mạng Tháng Tám, Quận 3, TP. Hồ Chí Minh'],
  ['Bùi Thanh Tâm', 'thanhtam.bui', '18 Trần Hưng Đạo, Ninh Kiều, Cần Thơ'], ['Hoàng Mai Phương', 'maiphuong.hoang', '64 Lạch Tray, Ngô Quyền, Hải Phòng'],
  ['Đỗ Đức Anh', 'ducanh.do', '9 Yersin, Phường 10, Đà Lạt'], ['Ngô Bảo Trân', 'baotran.ngo', '77 Phan Xích Long, Phú Nhuận, TP. Hồ Chí Minh'],
  ['Dương Hải Yến', 'haiyen.duong', '15 Nguyễn Thị Minh Khai, Nha Trang, Khánh Hòa'], ['Phan Nhật Minh', 'nhatminh.phan', '142 Xuân Thủy, Cầu Giấy, Hà Nội'],
  ['Trịnh Khánh Vy', 'khanhvy.trinh', '53 Lê Hồng Phong, Quy Nhơn, Gia Lai'], ['Lý Tuấn Kiệt', 'tuankiet.ly', '88 Nguyễn Văn Linh, Quận 7, TP. Hồ Chí Minh'],
  ['Mai Phương Linh', 'phuonglinh.mai', '36 Quang Trung, Hà Đông, Hà Nội'], ['Tạ Quang Vinh', 'quangvinh.ta', '21 Bạch Đằng, Sơn Trà, Đà Nẵng'],
  ['Hồ Diệu Linh', 'dieulinh.ho', '102 Phan Chu Trinh, Hội An, Đà Nẵng'], ['Cao Minh Khoa', 'minhkhoa.cao', '5 Võ Văn Tần, Quận 3, TP. Hồ Chí Minh'],
  ['Đinh Hương Giang', 'huonggiang.dinh', '40 Hoàng Văn Thụ, Thái Nguyên'], ['Võ Thành Đạt', 'thanhdat.vo', '19 Hùng Vương, Buôn Ma Thuột, Đắk Lắk'],
].map(([name, mail, address], n) => ({ name, email: `${mail}@example.com`, address, phone: `+8495${2014417 + n * 13579}` }));
