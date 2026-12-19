# ZIYOKOR o‘quv markazi

O‘quv markazi uchun sayt va boshqaruv tizimi. Tashrif buyuruvchilar saytda kurslar, o‘qituvchilar va natijalar bilan tanishib, ariza qoldiradi. Markaz admin paneldan o‘quvchilar, guruhlar, davomat, to‘lovlar va hisobotlarni yuritadi.

- **Sayt:** kurslar va kurs sahifalari, o‘qituvchilar, natijalar (CEFR, IELTS, Milliy sertifikat, boshqa yutuqlar) va sertifikat suratlari, fikrlar, xarita, onlayn ariza va bepul konsultatsiya formasi.
- **Admin panel:** dashboard va grafiklar, o‘quvchilar, o‘qituvchilar, kurslar, guruhlar, arizalar, davomat, to‘lovlar va qarzdorlik (har bir o‘quvchiga belgilangan oylik to‘lov, birinchi oy to‘liq hisoblanadi, shaxsiy chegirma), imtihon natijalari, bildirishnomalar, PDF/Excel hisobotlar, sozlamalar.
- Saytdagi barcha ma’lumotlar (manzil, telefon, o‘qituvchilar, natijalar, suratlar) admin paneldan kiritiladi. Kodda o‘ylab topilgan ma’lumot yo‘q.

Texnik topshiriq: [TZ.md](TZ.md).

## Texnologiyalar

| Qism | Texnologiya |
|---|---|
| Backend | Node.js 22+ (tavsiya: 24 LTS), Express 5, SQLite (better-sqlite3), bcrypt, helmet, zod |
| Frontend | React 18, React Router 7, Vite 6 |
| Server | Ubuntu 22.04 yoki 24.04, Nginx, systemd, Let’s Encrypt (certbot) |

```
backend/    API, ma’lumotlar bazasi va migratsiyalar, buyruqlar (scripts/), testlar
frontend/   sayt va admin panel (React)
deploy/     server fayllari: Nginx, systemd, yangilash skripti
```

Bitta Node jarayoni API'ni ham, yig‘ilgan saytni ham beradi. Ma’lumotlar bitta SQLite faylida saqlanadi. Bu 400 va undan ko‘p o‘quvchi uchun yetarli: kichik VPS (1 vCPU, 1–2 GB RAM, 20 GB disk) bemalol ko‘taradi.

## Kompyuterda ishga tushirish

Node.js 22 yoki undan yangisi kerak.

```bash
npm install
npm install --prefix backend
npm install --prefix frontend
cp backend/.env.example backend/.env    # development uchun o‘zgartirish shart emas
npm run create-admin                    # birinchi admin: login va parol so‘raladi
npm run dev
```

- Sayt: http://localhost:5173
- Admin panel: http://localhost:5173/admin

Tekshiruvlar:

```bash
npm test                          # backend testlari
npm run lint --prefix frontend    # kod uslubi
npm run build                     # production build (frontend/dist)
```

## Serverga o‘rnatish

Quyidagi buyruqlar Ubuntu serverda, `sudo` huquqi bor foydalanuvchi nomidan bajariladi. Kerakli narsalar:

- Ubuntu 22.04 yoki 24.04 VPS va unga SSH orqali kirish;
- domen: uning A yozuvi serverning IP manziliga qaratilgan bo‘lishi kerak (`www` ham kerak bo‘lsa, uni ham qarating).

Hammasi qayerda turadi:

| Joy | Nima |
|---|---|
| `/opt/ziyokor` | kod (GitHub’dan) |
| `/opt/ziyokor/backend/.env` | server sozlamalari va maxfiy kalit |
| `/var/lib/ziyokor` | ma’lumotlar bazasi, yuklangan rasmlar, zaxira nusxalar |
| `/etc/nginx/sites-available/ziyokor` | Nginx sozlamasi |
| `/etc/systemd/system/ziyokor*` | ilova xizmati va tungi zaxira nusxa |

Ilova `ziyokor` nomli alohida tizim foydalanuvchisi nomidan ishlaydi va faqat `/var/lib/ziyokor` papkasiga yoza oladi.

### 1. Serverni tayyorlash

```bash
sudo apt update && sudo apt upgrade -y
sudo timedatectl set-timezone Asia/Tashkent
sudo apt install -y nginx git curl build-essential python3 certbot python3-certbot-nginx
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable
```

### 2. Node.js 24 LTS

```bash
curl -fsSL https://deb.nodesource.com/setup_24.x -o nodesource_setup.sh
sudo bash nodesource_setup.sh
sudo apt install -y nodejs
node --version     # v24.x
which node         # /usr/bin/node bo‘lishi kerak (systemd fayllari shu yo‘lni ishlatadi)
```

### 3. Foydalanuvchi va papkalar

```bash
sudo useradd --system --create-home --home-dir /home/ziyokor --shell /usr/sbin/nologin ziyokor
sudo mkdir -p /opt/ziyokor /var/lib/ziyokor
sudo chown ziyokor:ziyokor /opt/ziyokor /var/lib/ziyokor
sudo chmod 700 /var/lib/ziyokor
```

### 4. Kodni GitHub’dan olish

Repo yopiq (private) bo‘lgani uchun server unga faqat o‘qish huquqi bor maxsus kalit (deploy key) bilan kiradi:

```bash
sudo -u ziyokor -H mkdir -p -m 700 /home/ziyokor/.ssh
sudo -u ziyokor -H ssh-keygen -t ed25519 -N "" -C "ziyokor-server" -f /home/ziyokor/.ssh/id_ed25519
sudo cat /home/ziyokor/.ssh/id_ed25519.pub
```

Chiqqan qatorni nusxalang. GitHub’da repo sahifasini oching va **Settings → Deploy keys → Add deploy key** ga joylang. **Allow write access** belgisini qo‘ymang. Keyin:

```bash
sudo -u ziyokor -H ssh -T git@github.com
```

Birinchi marta GitHub kaliti haqida so‘raydi. Ko‘rsatilgan barmoq izini [GitHub sahifasidagi ro‘yxat](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/githubs-ssh-key-fingerprints) bilan solishtiring va mos kelsa `yes` deb yozing. "successfully authenticated" yozuvi chiqsa, kalit ishlayapti. Endi kodni oling:

```bash
sudo -u ziyokor -H git clone git@github.com:AsrorjonTursunov/Ziyokor-oquv-markazi.git /opt/ziyokor
```

Server qaysi branch’dagi kodni ishlatsa, keyingi yangilanishlar ham o‘sha branch’dan olinadi. Ish hali `main` ga qo‘shilmagan bo‘lsa, branch’ni tanlang:

```bash
sudo -u ziyokor -H git -C /opt/ziyokor checkout feature/admin-foundation
```

### 5. Sozlamalar (.env)

Maxfiy kalit serverning o‘zida yaratiladi va faqat shu faylda saqlanadi:

```bash
SECRET=$(openssl rand -hex 32)
sudo -u ziyokor tee /opt/ziyokor/backend/.env > /dev/null <<EOF
NODE_ENV=production
SESSION_SECRET=$SECRET
DB_PATH=/var/lib/ziyokor/ziyokor.db
BACKUP_DIR=/var/lib/ziyokor/backups
UPLOAD_DIR=/var/lib/ziyokor/uploads
EOF
sudo chmod 600 /opt/ziyokor/backend/.env
unset SECRET
```

Qolgan sozlamalarning production uchun to‘g‘ri qiymatlari avtomatik qo‘yiladi: Node faqat `127.0.0.1:4000` da tinglaydi, cookie faqat HTTPS orqali yuboriladi, faqat shu serverdagi Nginx’ga ishoniladi. Barcha sozlamalar tavsifi: [backend/.env.example](backend/.env.example).

### 6. Kutubxonalar va build

```bash
cd /opt/ziyokor
sudo -u ziyokor -H npm ci --prefix backend --omit=dev
sudo -u ziyokor -H npm ci --prefix frontend
sudo -u ziyokor -H npm run build --prefix frontend
```

### 7. Birinchi admin

```bash
sudo -u ziyokor -H npm run create-admin --prefix /opt/ziyokor/backend
```

Login va parol so‘raladi (parol kamida 10 belgi). Bu buyruq ma’lumotlar bazasini ham yaratadi. Admin faqat shu buyruq bilan yaratiladi: kodda tayyor login yoki parol yo‘q.

### 8. Ilovani ishga tushirish (systemd)

```bash
sudo cp /opt/ziyokor/deploy/systemd/ziyokor.service \
        /opt/ziyokor/deploy/systemd/ziyokor-backup.service \
        /opt/ziyokor/deploy/systemd/ziyokor-backup.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now ziyokor
sudo systemctl enable --now ziyokor-backup.timer
curl -s http://127.0.0.1:4000/api/health     # {"status":"ok",...}
```

Ilova server qayta yoqilganda o‘zi ishga tushadi, xato bilan to‘xtasa 5 soniyadan keyin qayta ishga tushiriladi.

### 9. Nginx va HTTPS

Birinchi qatorda `example.uz` o‘rniga o‘z domeningizni yozing:

```bash
DOMAIN=example.uz
sudo cp /opt/ziyokor/deploy/nginx/ziyokor.conf /etc/nginx/sites-available/ziyokor
sudo sed -i "s/example\.uz/$DOMAIN/g" /etc/nginx/sites-available/ziyokor
sudo ln -s /etc/nginx/sites-available/ziyokor /etc/nginx/sites-enabled/ziyokor
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d "$DOMAIN" -d "www.$DOMAIN" --redirect
```

`www` manzili kerak bo‘lmasa, certbot buyrug‘idan `-d "www.$DOMAIN"` qismini olib tashlang va Nginx faylidagi `server_name` qatoridan `www.` bilan boshlanadigan nomni o‘chiring. Certbot HTTPS sertifikatini oladi, HTTP’dan HTTPS’ga yo‘naltirishni qo‘shadi va sertifikatni o‘zi yangilab turadi (tekshirish: `sudo certbot renew --dry-run`).

### 10. Tekshirish

- `https://DOMENINGIZ` saytni ochadi, `https://DOMENINGIZ/admin` admin panelga kirish sahifasini ochadi.
- `systemctl status ziyokor`: holati `active (running)` bo‘lishi kerak.
- `journalctl -u ziyokor -n 50`: ilova loglari.
- `sudo systemctl start ziyokor-backup && journalctl -u ziyokor-backup -n 5`: birinchi zaxira nusxa olinadi.
- `systemctl list-timers ziyokor-backup.timer`: keyingi tungi zaxira nusxa vaqti.

Keyin admin panelda **Sozlamalar** bo‘limiga markaz ma’lumotlarini kiriting: manzil, telefon, ish vaqti, ijtimoiy tarmoqlar, xarita, logotip va surat.

## Yangilash

GitHub’ga yangi kod yuborilgandan keyin serverda:

```bash
sudo bash /opt/ziyokor/deploy/update.sh
```

Skript kodni oladi, kutubxonalarni o‘rnatadi, saytni yig‘adi, zaxira nusxa oladi, ilovani qayta ishga tushiradi va ishlayotganini tekshiradi. Biror qadam xato bersa, skript o‘sha joyda to‘xtaydi va ishlab turgan sayt o‘zgarmaydi. Bazaga o‘zgartirish (migratsiya) kerak bo‘lsa, ilova uni ishga tushganda o‘zi bajaradi va undan oldin bazaning nusxasini oladi.

Agar yangi versiya ishlamasa, skript oldingi versiya raqamini (masalan, `cf01828`) chiqaradi. Unga qaytish:

```bash
sudo -u ziyokor -H git -C /opt/ziyokor reset --hard cf01828
sudo SKIP_PULL=1 bash /opt/ziyokor/deploy/update.sh
```

Yangi versiya bazani o‘zgartirib ulgurgan bo‘lsa va eski versiya u bilan ishlamasa, bazani yangilashdan oldin olingan nusxadan tiklang (pastga qarang).

## Zaxira nusxalar

**Avtomatik.** Har kuni tunda soat 03:00 da bazaning tekshirilgan nusxasi `/var/lib/ziyokor/backups/ziyokor-YYYYMMDD-HHMMSS.db` fayliga yoziladi. Yuklangan rasmlar `/var/lib/ziyokor/backups/uploads/` papkasiga ko‘chiriladi. Eng yangi 30 ta nusxa saqlanadi (`.env` dagi `BACKUP_KEEP`). Bundan tashqari, har bir migratsiyadan oldin (`pre-migration-*.db`) va har bir tiklashdan oldin (`pre-restore-*.db`) nusxa olinadi. Bular avtomatik o‘chirilmaydi.

**Qo‘lda nusxa olish:**

```bash
sudo systemctl start ziyokor-backup
```

**Nusxalar ro‘yxati:**

```bash
sudo -u ziyokor -H npm run restore --prefix /opt/ziyokor/backend
```

**Server tashqarisiga nusxa (muhim).** Server diski ishdan chiqsa, undagi nusxalar ham yo‘qoladi. Haftasiga kamida bir marta nusxalarni o‘z kompyuteringizga yuklab oling. Serverda:

```bash
sudo tar -czf /tmp/ziyokor-zaxira.tar.gz -C /var/lib/ziyokor backups
sudo chown "$USER" /tmp/ziyokor-zaxira.tar.gz
```

O‘z kompyuteringizda (Windows PowerShell), `USER@SERVER` o‘rniga SSH login va server manzilini yozing:

```powershell
scp USER@SERVER:/tmp/ziyokor-zaxira.tar.gz .
```

Yuklab olgach, serverdagi vaqtinchalik faylni o‘chiring: `rm /tmp/ziyokor-zaxira.tar.gz`. Nusxalarda o‘quvchilarning shaxsiy va moliyaviy ma’lumotlari bor: ularni xavfsiz joyda saqlang.

### Tiklash

```bash
sudo systemctl stop ziyokor
sudo -u ziyokor -H npm run restore --prefix /opt/ziyokor/backend -- ziyokor-20261219-030000.db
sudo systemctl start ziyokor
```

Buyruq faylni tekshiradi, tasdiqlash uchun `TIKLASH` so‘zini so‘raydi, hozirgi bazani `pre-restore-*.db` nomi bilan saqlab qo‘yadi va nusxada kerak bo‘lgan rasmlarni joyiga qaytaradi. Server ishlab turgan bo‘lsa, tiklash boshlanmaydi. Boshqa joydan olingan nusxani tiklash uchun avval uni `/var/lib/ziyokor/backups/` papkasiga ko‘chiring (`sudo chown ziyokor:ziyokor FAYL`).

## Xavfsizlik

Tizimda (TZ §19):

- parollar bcrypt bilan saqlanadi; admin paroli kamida 10 belgi;
- bitta IP manzildan 5 ta noto‘g‘ri urinishdan keyin login 15 daqiqaga yopiladi;
- sessiya cookie’si `HttpOnly`, `Secure`, `SameSite=Strict` va `__Host-` belgili. 8 soat harakatsizlikdan keyin, har qanday holatda esa 7 kundan keyin qayta kirish kerak bo‘ladi. Parol almashtirilsa, boshqa qurilmalardagi sessiyalar bekor bo‘ladi;
- boshqa saytlardan yuborilgan so‘rovlar rad etiladi (CSRF); xavfsizlik sarlavhalari qo‘yilgan (CSP, HSTS va boshqalar);
- barcha kiritilgan ma’lumotlar serverda tekshiriladi; SQL so‘rovlar faqat parametrlar bilan bajariladi;
- rasm fayllari nomiga emas, tarkibiga qarab tekshiriladi, SVG qabul qilinmaydi;
- maxfiy kalit faqat serverdagi `.env` faylida turadi, GitHub’ga yuborilmaydi;
- Node faqat `127.0.0.1` da tinglaydi, ilova cheklangan systemd muhitida ishlaydi.

Tavsiyalar:

- Serverga SSH kaliti bilan kiring. Kalit bilan kirish ishlayotganiga ishonch hosil qilgandan keyingina parol bilan kirishni o‘chiring, aks holda serverga kira olmay qolishingiz mumkin.
- `sudo apt install -y fail2ban unattended-upgrades`: SSH parolini tanlashga urinishlarni bloklaydi va xavfsizlik yangilanishlarini avtomatik o‘rnatadi.
- `.env` faylini va zaxira nusxalarni hech kimga bermang.
- Domen Cloudflare kabi proksi orqali ishlatilsa, Nginx’da haqiqiy IP sozlamasi (`real_ip`) kerak bo‘ladi, aks holda login cheklovi barcha foydalanuvchilarga birga qo‘llanadi.

## Muammolar va yechimlar

| Belgi | Sabab va yechim |
|---|---|
| Sayt o‘rniga **502 Bad Gateway** | Ilova ishlamayapti. `systemctl status ziyokor` va `journalctl -u ziyokor -n 50` loglarida sababni ko‘ring. |
| Ilova ishga tushmaydi: **"SESSION_SECRET production rejimida majburiy"** | `/opt/ziyokor/backend/.env` faylini tekshiring (5-qadam). |
| Admin panelga kirishda yoki ariza yuborishda **"So‘rov rad etildi."** | Nginx `Host` va `X-Forwarded-Proto` sarlavhalarini uzatmayapti, yoki sayt `http://` orqali ochilgan. Nginx faylidagi `proxy_set_header` qatorlari joyida ekanini tekshiring va saytni `https://` orqali oching. |
| Rasm yuklashda **413** xatosi | Nginx faylida `client_max_body_size 2m;` qatori bo‘lishi kerak. |
| **"Juda ko‘p noto‘g‘ri urinish..."** | 15 daqiqa kuting. Shoshilinch bo‘lsa, `sudo systemctl restart ziyokor` cheklovni tozalaydi. |
| Admin paroli esdan chiqdi | `sudo -u ziyokor -H npm run reset-admin-password --prefix /opt/ziyokor/backend` |
| `npm ci` paytida better-sqlite3 xatosi | `build-essential` va `python3` o‘rnatilganini tekshiring (1-qadam), keyin qayta urinib ko‘ring. |
| Yangilashdan keyin sayt eski ko‘rinishda | Brauzerda sahifani yangilang (Ctrl+F5). Sayt fayllari yangi nom bilan yig‘iladi, shuning uchun bu bir marta kifoya. |
