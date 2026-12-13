window.CLUB_DATA = (() => {
  const shooters = [
    ["Alen Grbac", "GSK Rijeka", [99, 100], [97, 100]],
    ["Tino Medvidović", "SK Protector", [96, 96], [96, 98]],
    ["Ozren Uiblager", "SK Protector", [96, 95], [91, 92]],
    ["Slaven Samsa", "SK Svarog", [94, 94], null],
    ["Dario Rožić", "SK Protector", [91, 96], [92, 88]],
    ["Enio Došen", "GSK Rijeka", [92, 95], [97, 94]],
    ["Željko Anić", "GSK Rijeka", [92, 94], [96, 92]],
    ["Hary Kukučević", "GSK Rijeka", [91, 94], [95, 96]],
    ["Enver Beriša", "GSK Rijeka", [97, 88], [90, 95]],
    ["Roman Stamatović", "SK Protector", [89, 93], [94, 94]],
    ["Ivica Blažević", "SK Protector", [88, 91], [96, 91]],
    ["Jasmin Begović", "SK Svarog", [91, 87], null],
    ["Danilo Dejanovčanin", "GSK Rijeka", [86, 91], null],
    ["Rolando Mazzarolli", "GSK Rijeka", [87, 90], [87, 88]],
    ["Andrej Podobnik", "SK Svarog", [88, 89], [87, 94]],
    ["Željko Kraljić", "GSK Rijeka", [79, 93], [91, 91]],
    ["Jakov Čulina", "SK Protector", [77, 92], [96, 94]],
    ["Leonardo Zvekan", "SK Protector", [82, 86], null],
    ["Bojan Šober", "SK Protector", [83, 85], [86, 86]],
    ["Marin Štrokač", "SK Rijeka", [79, 82], null],
    ["Željko Maletić", "SK Svarog", [81, 65], null],
    ["Miljenko Matijević", "GSK Rijeka", [64, 71], null],
    ["Viktor Šošić", "SK Rijeka", [79, 45], null],
    ["Žarko Žarković", "SK Protector", [49, 73], null],
    ["Tedi Besedić", "SK Protector", [53, 65], null],
    ["Noema Dekleva", "SK Protector", [80, 35], [84, 79]],
    ["Čedomir Debelić", "SK Protector", [85, 29], [94, 95]],
    ["Ana Matijević Vrdoljak", "SK Rječina", [34, 47], null],
    ["Marko Vukelić", "SK Protector", null, [95, 99]],
    ["Vanja Vasiljev", "SK Protector", null, [76, 92]]
  ];

  const makeResult = values => values ? { precision: values[0], rapid: values[1], total: values[0] + values[1] } : null;
  const slug = value => value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

  return {
    clubs: [
      { id: "svarog", name: "SK Svarog", logo: "assets/svarog.png" },
      { id: "gsk", name: "GSK Rijeka", logo: "assets/gsk-rijeka.png" },
      { id: "protector", name: "SK Protector", logo: "assets/protector.png" },
      { id: "rijeka", name: "SK Rijeka", logo: "assets/sk-rijeka.png" },
      { id: "rjecina", name: "SK Rječina", logo: "assets/rjecina.png" }
    ],
    shooters: shooters.map(([name, club, pistol, revolver]) => ({ id: slug(name), name, club, disciplines: { pistol: makeResult(pistol), revolver: makeResult(revolver) } })),
    events: [
      {
        id: "kolo-2",
        title: "2. kolo Riječke lige",
        subtitle: "SEZONA 2026./2027.",
        date: "",
        time: "",
        location: "Lokacija će biti objavljena",
        discipline: "Pištolj VK 10 + 10 · Revolver VK 10 + 10",
        description: "Najava drugog kola je otvorena. Točan datum, satnicu i domaćina objavit ćemo čim organizator potvrdi podatke.",
        status: "Najava"
      },
      {
        id: "kolo-1",
        title: "1. kolo Riječke lige",
        subtitle: "SEZONA 2026./2027.",
        date: "2026-12-12",
        time: "",
        location: "Rijeka",
        discipline: "Pištolj VK 10 + 10 · Revolver VK 10 + 10",
        description: "Prvo kolo nove sezone okupilo je pet riječkih klubova. Službeni rezultati za pištolj, revolver i sveukupni poredak dostupni su u aplikaciji i izvornom PDF dokumentu.",
        status: "Završeno"
      }
    ],
    posts: [
      {
        id: "prvo-kolo-2026",
        title: "Nova sezona otvorena prvim kolom u Rijeci",
        excerpt: "Alen Grbac vodi u obje discipline i u sveukupnom poretku. Pogledajte rezultate prvog od šest ligaških kola.",
        category: "Liga",
        author: "Bruno K.",
        date: "2026-12-12",
        readTime: 3,
        image: "liga",
        content: "Prvo kolo Riječke streljačke lige u sezoni 2026./2027. odigrano je 12. prosinca 2026. Natjecanje je okupilo pet klubova, a pucalo se u disciplinama pištolj VK 10 + 10 i revolver VK 10 + 10.\nAlen Grbac, član GSK Rijeke, uvjerljivo je na vrhu obje pojedinačne ljestvice. U pištolju je osvojio 199 krugova, a u revolveru 197, što mu je donijelo ukupno 396 krugova i prvo mjesto u sveukupnom poretku.\nU pištolju ga prate Tino Medvidović sa 192 i Ozren Uiblager sa 191 krugom. U revolveru Marko Vukelić i Tino Medvidović dijele 194 kruga, ali Vukelić zauzima drugo mjesto zbog bolje brze paljbe.\nSve službene rezultate možete otvoriti u modulu Riječka liga, a izvorni PDF sačuvan je u dokumentima lige."
      },
      {
        id: "kako-se-boduje",
        title: "Vodič kroz ligu: što se boduje i kako nastaje sveukupni poredak",
        excerpt: "Šest kola, tri najbolja rezultata i zbroj dvije discipline — kratki vodič za sve članove.",
        category: "Vijesti",
        author: "Keri",
        date: "2026-12-12",
        readTime: 4,
        image: "none",
        content: "Riječku streljačku liga čini pet klubova. Sezona obuhvaća šest kola, a za konačan poredak zbrajaju se tri najbolja pojedinačna kola svakog strijelca.\nPištolj i revolver imaju zasebne ljestvice. Strijelci ne moraju nastupiti u obje discipline, ali sveukupni poredak čine oni koji imaju rezultat u obje. Sveukupni rezultat je zbroj pištolja i revolvera te donosi titulu najboljeg strijelca lige.\nU obje discipline puca se precizna i brza paljba. Kod pištolja brza paljba traje 10 sekundi za pet metaka. Kod revolvera puca se pet metaka, svaki u zasebnom intervalu od tri sekunde.\nAko se u pištolju ili revolveru dvojica ili više strijelaca izjednače ukupnim rezultatom, prednost ima onaj s boljim rezultatom u brzoj paljbi."
      },
      {
        id: "precizna-i-brza",
        title: "Dvije paljbe, dva ritma: preciznost pod pritiskom",
        excerpt: "O tome kako različiti ritmovi ispituju koncentraciju, tehniku i mirnoću svakog strijelca.",
        category: "Blog",
        author: "Bruno K.",
        date: "2026-12-12",
        readTime: 3,
        image: "none",
        content: "Streljaštvo često izgleda kao sport statične mirnoće, ali svaki strijelac zna koliko se ritam mijenja između precizne i brze paljbe. Upravo je ta promjena jedan od najljepših izazova Riječke lige.\nPrecizna paljba daje prostor za smirenost i ponavljanje tehnike. Pet metaka u pet minuta nije samo provjera nišanjenja, nego i strpljenja, disanja i sposobnosti da se svaki metak promatra zasebno.\nBrza paljba unosi drugačiji pritisak. Kod pištolja pet metaka treba biti ispaljeno u deset sekundi, dok revolver traži pet pojedinačnih intervala od tri sekunde. Tehnika tada mora biti toliko uvježbana da strijelac ne razmišlja o pokretima, nego samo o izvedbi.\nRezultat je ukupna slika obje paljbe. Upravo zato trening nije samo broj ispaljenih metaka, nego razvoj sigurnog i ponovljivog ritma."
      }
    ],
    documents: [
      {
        id: "rezultati",
        title: "Riječka liga 2026./2027. — 1. kolo",
        category: "Službeni rezultati",
        type: "PDF",
        size: "344 KB",
        date: "2026-12-12",
        path: "docs/Riječka liga 2026-2027 - 1. kolo.pdf",
        filename: "Riječka liga 2026-2027 - 1. kolo.pdf"
      },
      {
        id: "pravila",
        title: "Pravila i način bodovanja lige",
        category: "Pravila i propisi",
        type: "DOCX",
        size: "15 KB",
        date: "2026-12-12",
        path: "docs/Riječka streljačka liga - Bruno i Keri.docx",
        filename: "Riječka streljačka liga - Bruno i Keri.docx"
      }
    ],
    messages: {
      klub: [
        { author: "Keri", time: "18:42", text: "Dobro došli u RSL chat. Ovdje možemo dogovarati treninge, prijave i sve oko lige." },
        { author: "Bruno K.", time: "18:48", text: "Rezultati prvog kola i pravila su sada spremljeni u dokumente. Sve je na jednom mjestu.", own: true },
        { author: "Keri", time: "18:51", text: "Odlično. Termin drugog kola objavljujemo čim ga domaćin potvrdi." }
      ],
      liga: [
        { author: "Keri", time: "19:02", text: "Kanal je namijenjen najavama kola, prijavama ekipa i rezultatima Riječke lige." },
        { author: "Bruno K.", time: "19:10", text: "Prvo kolo je uneseno. U sveukupnom poretku trenutno vodi Alen Grbac sa 396 krugova.", own: true }
      ],
      pistol: [
        { author: "Keri", time: "19:15", text: "Ovdje dogovaramo treninge i teme vezane uz pištolj VK 10 + 10." }
      ],
      revolver: [
        { author: "Keri", time: "19:16", text: "Kanal za revolver VK 10 + 10, tehniku i dogovor treninga." }
      ]
    },
    locations: [
      { id: "svarog", name: "SK Svarog", address: "Rijeka · adresa streljane za dopunu", note: "Klub osnivač", lat: 45.3271, lng: 14.4422 },
      { id: "gsk", name: "GSK Rijeka", address: "Drenovski put 26, Rijeka", note: "Osnivač · sjedište kluba", lat: 45.3526689, lng: 14.4316460 },
      { id: "protector", name: "SK Protector", address: "Strossmayerova 4, Rijeka", note: "Osnivač · sjedište kluba", lat: 45.3264790, lng: 14.4498419 },
      { id: "rijeka", name: "SK Rijeka", address: "Rijeka · adresa streljane za dopunu", note: "Klub osnivač", lat: 45.3370, lng: 14.4270 },
      { id: "rjecina", name: "SK Rječina", address: "Verdieva 11, Rijeka", note: "Osnivač · sjedište kluba", lat: 45.3244252, lng: 14.4434885 }
    ]
  };
})();
