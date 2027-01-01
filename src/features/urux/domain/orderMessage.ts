import type { StoreOrder } from '../store';

/** They downloaded this file before, and there is a newer one. */
export const isBehind = (o: StoreOrder) => Boolean(o.file && o.downloadedVersion && o.downloadedVersion !== o.file.version);

/**
 * WhatsApp opened on the buyer's chat with a message ready; a person still presses send.
 * Written to the customer, so always in Arabic. Null for an order with no file to give.
 */
export function orderWhatsApp(o: StoreOrder): string | null {
  if (!o.link || !/^07\d{9}$/.test(o.customer.phone)) return null;
  const lines = [`هلا ${o.customer.name}،`];
  if (isBehind(o) && o.file) {
    lines.push(`نزلت نسخة جديدة من ${o.plan.appName}: ${o.file.version}`);
    const changes = o.file.news.flatMap((n) => (n.notes.ar || n.notes.en).split('\n'));
    if (changes.length) lines.push('', 'شنو الجديد:', ...changes.map((c) => `- ${c}`));
    lines.push('', 'تنزّلها بدون دفع من رابط طلبك:');
  } else {
    lines.push(`هذا رابط طلبك لـ${o.plan.appName}. منه تنزّل الملف، ومنه توصلك النسخ الجديدة:`);
  }
  lines.push(o.link, '', 'الرابط إلك بس، لا تشاركه.');
  return `https://wa.me/964${o.customer.phone.slice(1)}?text=${encodeURIComponent(lines.join('\n'))}`;
}
