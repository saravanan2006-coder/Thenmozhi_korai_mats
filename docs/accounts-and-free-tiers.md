# Accounts and free tiers — what you must create

Verified **December 2026**. Free tiers change; re-check each page at signup and
tell me if a limit moved before we rely on it.

> **Never paste secrets into this chat.** API keys, passwords, database URLs and
> SMTP credentials go into `.env.local` on your machine (and later, the server's
> environment). I only need non-secret identifiers: project ref, region, bucket
> name, sender domain, and whether signup succeeded.

## 1. Zero-cost accounts (create in this order)

| # | Service | What it is for | Verified free limits | Card needed? |
| --- | --- | --- | --- | --- |
| 1 | **GitHub** | Repo, CI, Dependabot, CodeQL, branch protection | Unlimited public repos; Actions minutes free on public repos | No |
| 2 | **Cloudflare** | DNS, CDN, WAF, R2, Turnstile | Unlimited bandwidth/requests; 5 WAF rules; 1 rate-limit rule; Turnstile unlimited | No |
| 3 | **Neon** | Production PostgreSQL | 100 projects; 100 CU-hours/project/mo; 1 GB storage; 5 GB egress; 10 branches; pooled endpoint | No |
| 4 | **Oracle Cloud** | The app VM (storefront + Medusa + Redis) | Always Free ARM: **2 OCPU / 12 GB** (reduced from 4/24 in June 2026), 200 GB block storage, 10 TB egress/mo | **Yes** (identity verification, no charge) |
| 5 | **Brevo** | Transactional email (orders, shipping) | 300 emails/day (~9,000/mo), API + SMTP | No |
| 6 | **Sentry** | Error monitoring | 5,000 errors/mo, 1 project | No |
| 7 | **Tawk.to** | Live chat widget | Free forever, unlimited agents | No |
| 8 | **Google Search Console** | Indexing, queries | Free | No |
| 9 | **Google Analytics 4** *(optional)* | Marketing analytics | Free | No |

**Only paid item: the domain.** Expect ~₹700–1,200/year for `.com` / `.in`.
Recommendation: buy from Cloudflare Registrar (at-cost, no upsell) or a local
registrar you already trust. No hosting, no database, no email cost.

## 2. Deliberately not used

| Service | Why not |
| --- | --- |
| **Vercel Hobby** | Terms restrict it to personal, non-commercial use. A store selling products there can be taken down. Pro is ~$20/mo — not worth it when the VM is free. |
| **Render free web service** | Sleeps after 15 min; a cold backend breaks checkout and kills worker jobs mid-flight. |
| **Supabase free** | 500 MB DB (vs Neon's 1 GB) and projects pause when idle. |
| **Upstash free Redis** | 500K commands/month; our own rate limiter alone exceeds it. We self-host Redis on the VM (no durable data, so no risk). |
| **Cloudinary free** | 25 credits/month expire quickly at catalogue size; R2 + `sharp` gives unlimited derivatives at zero cost. |
| **Cloudflare Images** | Paid ($5/mo). |
| **ngrok** | Paid for custom domains; Cloudflare Tunnel is free if we need one. |

## 3. Signup notes that save you an hour

**Oracle Cloud (the only fiddly one)**

1. Choose the **home region closest to Chennai** (e.g. Mumbai/Hyderabad). It cannot be changed later.
2. Pick **Ubuntu 24.04 ARM (aarch64)**, shape `VM.Standard.A1.Flex`, 2 OCPU / 12 GB.
3. "Out of capacity" on free ARM is common — retry at off-peak or pick another availability domain; do not upgrade to paid.
4. Block storage: 200 GB total free. 100 GB is plenty for us.
5. After creation: download the SSH key, keep it out of the repo, and immediately
   set an ingress rule allowing **only 80/443** (Cloudflare) and SSH from your IP.

**Cloudflare**

1. Add the site, keep the nameservers Cloudflare gives you.
2. Create the R2 bucket **after** the domain is active (R2 needs the account, not the domain).
3. Turnstile site key: use the *managed* widget, hostname = your domain + `localhost` for dev.

**Neon**

1. Region: **AWS ap-south-1 (Mumbai)** — closest to the customers and the VM.
2. Copy **both** connection strings: the pooled one (`-pooler`) for the app and the
   direct one for migrations. Medusa needs the pooled URL at runtime.

**Brevo**

1. Authenticate the sending domain (SPF, DKIM, DMARC records at Cloudflare).
2. DMARC start with `p=none`, then move to `quarantine` after two weeks of clean reports.

## 4. What to send me (non-secret only)

- [ ] GitHub repo URL (public)
- [ ] Domain name, and whether you own it already
- [ ] Neon: project region + confirmation that the pooled string works
- [ ] Oracle: region, VM shape, public IP **range** (or "done, IP is X")
- [ ] Cloudflare: zone active? R2 bucket name
- [ ] Brevo: sender address (e.g. `orders@yourdomain.com`) and domain authenticated?
- [ ] Sentry: project created?
- [ ] GSTIN, legal entity name, registered address, phone (needed on invoices/receipts; not secret but legally sensitive)
      — **you are not GST-registered, so no GSTIN is expected**; we print a plain invoice / bill of supply
- [ ] UPI ID + payee name (Phase 4)

Anything that looks like a credential: paste it into `.env.local`, not here.

## 5. Cost reality check

| Item | Monthly cost at launch |
| --- | --- |
| Domain (amortised) | ≈ ₹60–100 |
| Everything else | ₹0 |
| **Total** | **≈ ₹60–100/month** |

Upgrade triggers, in order: Brevo 300/day exceeded → Brevo Starter (~$9);
Neon 1 GB exceeded → Launch (~$19); Oracle VM too small → any ₹500/mo VPS
(compose file moves unchanged). None of these are needed on day one.
