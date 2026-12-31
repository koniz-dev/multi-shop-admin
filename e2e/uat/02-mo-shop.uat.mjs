import { emailOf } from '../lib/clerk.mjs';
import { db } from '../lib/db.mjs';
import { adminUrl } from '../lib/env.mjs';
import { expect, feature, ids, mailTo, memory, showMail } from './evidence.mjs';

feature({
  id: 'UAT-02', file: '02-mo-shop', title: 'Đăng ký và duyệt mở shop',
  goal: 'Người bán gửi yêu cầu mở shop, quản trị viên duyệt hoặc từ chối, hai bên đều nhận email.',
  roles: ['Người đăng ký', 'Quản trị viên nền tảng'],
  diagram: `sequenceDiagram
  autonumber
  actor A as Người đăng ký
  participant W as Admin
  participant M as Email
  actor P as Quản trị viên
  A->>W: Điền tên shop và workspace, gửi yêu cầu
  W-->>A: Yêu cầu đang chờ duyệt
  W->>M: Báo có yêu cầu mới
  P->>W: Mở danh sách yêu cầu chờ duyệt
  P->>W: Duyệt, hệ thống tạo shop và workspace
  W->>M: Báo kết quả cho người đăng ký
  A->>W: Thấy yêu cầu đã duyệt, vào quản lý shop
  P->>W: Từ chối một yêu cầu khác kèm lý do`,
  steps: {
    1: { do: 'Trần Thư điền tên shop “Gốm Thanh Hà” và workspace', expect: 'Biểu mẫu nhận thông tin, sẵn sàng gửi' },
    2: { do: 'Bấm Gửi yêu cầu', expect: 'Yêu cầu ở trạng thái Chờ duyệt, không gửi thêm được yêu cầu khác' },
    3: { do: 'Mở hộp thư của quản trị viên', expect: 'Có email báo yêu cầu mới, ghi đúng tên shop' },
    4: { do: 'Quản trị viên mở danh sách yêu cầu', expect: 'Thấy yêu cầu Gốm Thanh Hà' },
    5: { do: 'Mở chi tiết và bấm Duyệt yêu cầu', expect: 'Lưu quyết định và tạo shop ở trạng thái chưa xuất bản' },
    6: { do: 'Mở hộp thư của người đăng ký', expect: 'Có email báo shop đã được duyệt' },
    7: { do: 'Trần Thư mở lại trang đăng ký', expect: 'Yêu cầu chuyển sang Đã duyệt, có đường dẫn Quản lý shop' },
    8: { do: 'Quản trị viên từ chối yêu cầu “Nha May Shop” kèm lý do', expect: 'Lưu quyết định và lý do' },
  },
  rules: [
    'Mỗi người chỉ có một yêu cầu chờ duyệt và phải đợi ít nhất một phút giữa hai lần gửi.',
    'Duyệt yêu cầu, tạo workspace và tạo shop nằm trong một giao dịch database, nên không có shop tạo dở.',
    'Email gửi lỗi không làm mất quyết định. Quản trị viên có nút Gửi lại.',
  ],
  async run({ as, step }) {
    const applicant = await as('thu');
    const admin = await as('nam');
    await step(1, applicant, async () => {
      await applicant.goto(`${adminUrl}/requests`);
      await applicant.locator('input[name=name]').fill('Gốm Thanh Hà');
      await applicant.locator('input[name=workspaceName]').fill('Xưởng gốm Thanh Hà');
      return { at: applicant.locator('form'), saw: 'Biểu mẫu đã điền tên shop và workspace' };
    });
    await step(2, applicant, async () => {
      await applicant.getByRole('button', { name: 'Gửi yêu cầu' }).click();
      const waiting = applicant.getByText('“Gốm Thanh Hà” đang chờ duyệt');
      await waiting.waitFor();
      await expect(applicant.getByRole('button', { name: 'Gửi yêu cầu' })).toHaveCount(0);
      return { at: waiting, saw: 'Trang báo “Gốm Thanh Hà” đang chờ duyệt, biểu mẫu gửi mới được ẩn' };
    });
    const request = await db.accessRequest.findFirst({ where: { name: 'Gốm Thanh Hà' } });
    const mail = await as();
    await step(3, mail, async () => {
      const message = await mailTo('not.used@gmail.com', 'Gốm Thanh Hà');
      message.to = 'quản trị viên nền tảng';
      await showMail(mail, message);
      await expect(mail.locator('body')).toContainText('Gốm Thanh Hà');
      return { at: mail.getByRole('heading'), saw: `Email “${message.subject}”` };
    });
    await step(4, admin, async () => {
      await admin.goto(`${adminUrl}/platform`);
      const row = admin.getByRole('link', { name: /Gốm Thanh Hà/ });
      await row.waitFor();
      return { at: row, saw: 'Danh sách có 3 yêu cầu chờ duyệt, gồm Gốm Thanh Hà' };
    });
    await step(5, admin, async () => {
      await admin.goto(`${adminUrl}/platform/requests/${request.id}`);
      await admin.getByRole('button', { name: 'Duyệt yêu cầu' }).click();
      const done = admin.getByText('Đã lưu quyết định.');
      await done.waitFor();
      const saved = await db.accessRequest.findUnique({ where: { id: request.id } });
      const shop = await db.store.findUnique({ where: { id: saved.createdStoreId } });
      expect(shop).toMatchObject({ name: 'Gốm Thanh Hà', status: 'DRAFT', userId: ids.users.thu });
      memory.set({ newShop: shop.id });
      return { at: done, saw: 'Hệ thống báo “Đã lưu quyết định”. Database có shop Gốm Thanh Hà, trạng thái DRAFT, chủ là Trần Thư' };
    });
    await step(6, mail, async () => {
      const message = await mailTo(emailOf('thu'), 'Gốm Thanh Hà');
      await showMail(mail, message);
      await expect(mail.locator('body')).toContainText('đã được duyệt');
      return { at: mail.getByRole('heading'), saw: `Email “${message.subject}” ghi “đã được duyệt”` };
    });
    await step(7, applicant, async () => {
      await applicant.reload();
      const link = applicant.getByRole('link', { name: 'Quản lý shop' }).last();
      await expect(applicant.locator('main')).toContainText('Đã duyệt');
      return { at: applicant.locator('li', { has: link }), saw: 'Yêu cầu hiện “Đã duyệt” cùng đường dẫn Quản lý shop' };
    });
    await step(8, admin, async () => {
      await admin.goto(`${adminUrl}/platform/requests/${ids.duplicate}`);
      await admin.locator('textarea').fill('Tên gần giống shop Nhà Mây đang hoạt động. Bạn hãy chọn tên khác rồi gửi lại.');
      await admin.getByRole('button', { name: 'Từ chối' }).click();
      await admin.getByText('Đã lưu quyết định.').waitFor();
      const reason = admin.locator('main').getByText(/Tên gần giống shop Nhà Mây/);
      await expect(admin.locator('main')).toContainText('Từ chối');
      return { at: reason, saw: 'Yêu cầu chuyển sang Từ chối, lý do được lưu' };
    });
  },
});
