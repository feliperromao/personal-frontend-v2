export function whatsappNumber(phone: string): string | undefined {
  const input = phone.trim();
  if (!/^\+?[\d\s().-]+$/.test(input)) return;

  const digits = input.replace(/\D/g, '');
  if (input.startsWith('+')) return /^[1-9]\d{7,14}$/.test(digits) ? digits : undefined;
  if (/^[1-9]\d{9,10}$/.test(digits)) return `55${digits}`;
  if (/^55[1-9]\d{9,10}$/.test(digits)) return digits;
}

export function studentAccessWhatsappUrl({ phone, email, password }: { phone: string; email: string; password: string }) {
  const number = whatsappNumber(phone);
  if (!number) return;

  const message = [
    'Seu acesso ao MyPersonal foi criado',
    'acesse: https://www.mypersonal.app.br/login',
    `email: ${email}`,
    `senha: ${password}`,
  ].join('\n');

  const url = new URL(`https://wa.me/${number}`);
  url.searchParams.set('text', message);
  return url.href;
}
