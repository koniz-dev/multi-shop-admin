import { escapeHtml, mailErrorCode, mailLanguage, mailLink, mailPage, sendMail } from '@/lib/mailer';
import { orderCharges, orderNumber, orderTotal } from '@/lib/order-state';
import prismadb from '@/lib/prismadb';

/** Sends the buyer's confirmation once. Returns what happened, or 'busy' if a send just ran. */
export async function sendOrderEmail(orderId: string): Promise<'sent' | 'failed' | 'busy'> {
  const now = new Date();
  const leaseUntil = new Date(now.getTime() + 60_000);
  const claim = await prismadb.orderEmail.updateMany({
    where: { orderId, status: { not: 'SENT' }, availableAt: { lte: now } },
    data: { attempts: { increment: 1 }, availableAt: leaseUntil },
  });
  if (!claim.count) return 'busy';

  const where = { orderId, availableAt: leaseUntil };
  try {
    const order = await prismadb.order.findUniqueOrThrow({
      where: { id: orderId },
      include: {
        store: { select: { name: true } },
        checkout: { select: { amount: true, returnCart: true, shippingAmount: true, discountAmount: true, discountCode: true } },
        orderItems: {
          orderBy: { id: 'asc' },
          include: {
            variant: {
              select: {
                price: true,
                product: { select: { name: true } }, color: { select: { name: true } }, size: { select: { label: true } },
              },
            },
          },
        },
      },
    });
    if (!order.customerEmail) throw new Error(`Order ${orderId} has no email address`);

    const { locale, t, format } = mailLanguage(order.locale);
    const money = (value: number) => format.number(value, 'price');
    const shop = order.store.name;
    const number = orderNumber(order.id);
    const items = order.orderItems.map((item) => ({
      name: item.productName ?? item.variant.product.name,
      option: `${item.variant.color.name}, ${item.variant.size.label}`,
      quantity: item.quantity,
      total: money((item.unitAmount === null ? item.variant.price : item.unitAmount / 100) * item.quantity),
    }));
    const total = money(orderTotal(order));
    const { shipping, discount, code } = orderCharges(order.checkout);
    const charges = [
      ...(discount ? [{ label: t('order.discount', { code: code ?? '' }), value: `-${money(discount)}` }] : []),
      ...(shipping ? [{ label: t('order.shipping'), value: money(shipping) }] : []),
    ];
    const intro = t('order.intro', { shop, number });
    // Checkout already limited this address to a trusted storefront.
    const cart = order.checkout?.returnCart;
    const action = cart && order.trackingToken ? {
      href: mailLink(`${new URL(cart).pathname.replace(/\/cart$/, '')}/orders/${order.id}?key=${order.trackingToken}`, cart),
      label: t('order.action'),
    } : undefined;
    const greeting = order.customerName ? t('order.greeting', { name: order.customerName }) : null;

    await sendMail({
      to: order.customerEmail,
      fromName: shop,
      messageId: `order.${order.id}`,
      subject: t('order.subject', { shop, number }),
      text: [
        ...(greeting ? [greeting, ''] : []),
        intro, '',
        ...items.map((item) => `${item.quantity} × ${item.name} (${item.option}): ${item.total}`),
        ...charges.map(({ label, value }) => `${label}: ${value}`),
        `${t('order.total')}: ${total}`,
        ...(order.address ? ['', `${t('order.address')}: ${order.address}`] : []),
        ...(action ? ['', `${action.label}: ${action.href}`] : []),
      ].join('\n'),
      html: mailPage({
        locale,
        heading: t('order.heading'),
        body: `${greeting ? `<p style="margin:0 0 12px">${escapeHtml(greeting)}</p>` : ''}
<p style="margin:0 0 20px">${escapeHtml(intro)}</p>
<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:15px">
${items.map((item) => `<tr><td style="padding:12px 12px 12px 0;border-top:1px solid #dfe3eb"><strong>${escapeHtml(item.name)}</strong><br><span style="color:#5b6270">${escapeHtml(item.option)} × ${item.quantity}</span></td><td align="right" valign="top" style="padding:12px 0;border-top:1px solid #dfe3eb;white-space:nowrap">${escapeHtml(item.total)}</td></tr>`).join('\n')}
${charges.map(({ label, value }) => `<tr><td style="padding:12px 0;border-top:1px solid #dfe3eb">${escapeHtml(label)}</td><td align="right" style="padding:12px 0;border-top:1px solid #dfe3eb;white-space:nowrap">${escapeHtml(value)}</td></tr>`).join('\n')}
<tr><td style="padding:12px 0;border-top:2px solid #17191f"><strong>${escapeHtml(t('order.total'))}</strong></td><td align="right" style="padding:12px 0;border-top:2px solid #17191f;white-space:nowrap"><strong>${escapeHtml(total)}</strong></td></tr>
</table>
${order.address ? `<p style="margin:12px 0 0"><span style="color:#5b6270">${escapeHtml(t('order.address'))}</span><br>${escapeHtml(order.address)}</p>` : ''}`,
        action,
        footer: t('order.footer', { shop }),
      }),
    });
  } catch (error) {
    console.error('[ORDER_EMAIL]', orderId, error instanceof Error ? error.message : error);
    await prismadb.orderEmail.updateMany({
      where,
      data: { status: 'FAILED', lastError: mailErrorCode(error), availableAt: new Date(Date.now() + 15_000) },
    });
    return 'failed';
  }

  await prismadb.orderEmail.updateMany({ where, data: { status: 'SENT', sentAt: new Date(), lastError: null } });
  return 'sent';
}
