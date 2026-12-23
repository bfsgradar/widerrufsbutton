// Start: node example.mjs  →  http://localhost:3000/widerruf
import { createServer } from 'node:http';
import { appendFile } from 'node:fs/promises';
import { createWithdrawHandler } from './widerruf.mjs';

const widerruf = createWithdrawHandler({
  shop: 'Muster-Shop',
  save: (erklaerung) => appendFile('widerrufe.jsonl', JSON.stringify(erklaerung) + '\n'), // im Shop: in die Datenbank
  sendMail: async (mail) => console.log('Mail an', mail.to, '\n' + mail.text), // im Shop: z. B. nodemailer
});

createServer((req, res) => {
  if (req.url.split('?')[0] === '/widerruf') return widerruf(req, res);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.end('<!doctype html><html lang="de"><title>Muster-Shop</title><footer><a href="/widerruf">Vertrag widerrufen</a></footer></html>');
}).listen(3000, () => console.log('http://localhost:3000/widerruf'));
