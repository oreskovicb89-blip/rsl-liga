# RSL — GitHub i Supabase postavke

## GitHub Pages

1. Na GitHubu otvori novi repozitorij naziva `rsl-liga`.
2. Prenesi datoteke projekta u granu `main`. Lokalni izvorni WhatsApp dokumenti i duplikati PDF/DOCX datoteka isključeni su iz repozitorija; aplikacija koristi kopije u `assets` i `docs`.
3. U repozitoriju otvori **Settings → Pages** i za izvor odaberi **GitHub Actions**.
4. Pripremljeni radni tijek `.github/workflows/pages.yml` objavljuje stranicu nakon svakog push-a u `main`.
5. Javna adresa bit će `https://KORISNIK.github.io/rsl-liga/`.

Aplikacija ne treba Node.js ni build naredbu. QR kod na javnom hostingu koristi adresu hostinga i ne treba lokalni Wi-Fi server.

## Supabase

1. Otvori novi Supabase projekt.
2. U SQL Editoru pokreni `supabase/schema.sql`.
3. U Auth postavkama omogući e-poštu i lozinku te otvori administratorski račun.
4. U SQL Editoru dodaj UUID administratorskog računa:

```sql
insert into public.admin_members (user_id)
values ('UUID-ADMINISTRATORSKOG-RACUNA');
```

Shema sadrži klubove, natjecatelje, kola, rezultate, objave, događaje, poruke, dokumente, administratorske ovlasti i Storage bucketove za slike i dokumente. `online-config.example.js` predložak je za podatke projekta; ne sadrži stvarne ključeve.

Nakon pripreme projekta:

1. U RSL aplikaciji otvori **Administracija → Poveži bazu**.
2. Unesi Supabase URL i javni `anon` ključ.
3. Prijavi se administratorskom e-poštom i lozinkom.
4. Odaberi **Sinkroniziraj** za dohvat podataka ili **Prenesi lokalne podatke** za početni prijenos natjecatelja, rezultata, zapisa i događaja.
5. Nakon toga novi unosi automatski koriste online bazu, a lokalna kopija ostaje kao rezerva.

Sinkronizacija lokalne aplikacije sa Supabase projektom nije aktivna dok se ne unesu stvarni projekt i ključevi. Lokalni motor i lokalna pohrana rade neovisno o Supabaseu. Tajni `service_role` ključ ne smije se nikada staviti u aplikaciju ili GitHub repozitorij.
