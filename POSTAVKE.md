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

Shema sadrži klubove, natjecatelje, lige i kupove, kola, rezultate, objave, događaje, poruke, dokumente, administratorske ovlasti i Storage bucketove za slike i dokumente. Rezultati i sadržaji odvojeni su stupcem `league_id`, a profili natjecatelja zajednički su svim ligama. Kod postojeće instalacije bez tablice `leagues` pokreni `supabase/multi-league.sql`; nova instalacija koristi samo ažurirani `supabase/schema.sql`.

`online-config.example.js` predložak je za podatke projekta; ne sadrži stvarne ključeve.

Nakon pripreme projekta:

1. U RSL aplikaciji otvori **Administracija → Poveži bazu**.
2. Unesi Supabase URL i javni `anon` ključ.
3. Prijavi se administratorskom e-poštom i lozinkom.
4. Odaberi **Sinkroniziraj** za dohvat podataka ili **Prenesi lokalne podatke** za početni prijenos natjecatelja, rezultata, zapisa i događaja.
5. Nakon toga novi unosi automatski koriste online bazu, a lokalna kopija ostaje kao rezerva.

Ako projekt već nije upisan u `online-config.js`, sinkronizacija nije aktivna dok se ne unesu stvarni projekt i javni ključ. Lokalni motor i lokalna pohrana rade neovisno o Supabaseu. Tajni `service_role` ključ ne smije se nikada staviti u aplikaciju ili GitHub repozitorij.

Lokalni agent u **Administracija → Agent** prihvaća jednog ili više natjecatelja, svakog u zasebnom retku. Primjer: `Alen Grbac, pištolj 90 95, revolver 92 96, 2. kolo`. Nakon analize obavezno provjeri pregled prije spremanja. Ispisi ljestvica, članova i rezultata kola formatirani su za A4 i mogu se spremiti kao PDF kroz izbornik ispisa preglednika.

## Wagner kup

`wagner-data.js` sadrži 131 jedinstvenog natjecatelja, 76 povijesnih rezultata, 22 kluba i 17 ekipa iz izvornog Excela `docs/2. Wagner kup stari.xlsm`. Format `wagner300` koristi jedan zbroj precizne i brze paljbe do 300. `wagner-2026` je završena arhiva, a `wagner-2027` novo izdanje s istim popisom sudionika i praznim rezultatima. SQL migracija je u `supabase/wagner-import.sql`. Agent prihvaća i redoslijed `Kuduz Luka 133 147, 1. kolo` i `Luka Kuduz 133 147, 1. kolo`.
