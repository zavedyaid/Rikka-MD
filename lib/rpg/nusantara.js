// Isi petualangan. pilihan: [label tombol, peluang berhasil, hasil sukses, hasil gagal]
export const KOTA = {
 "jakarta": {
  "nama": "Jakarta",
  "tiket": 30_000,
  "adegan": [
   {
    "cerita": "Macet total di Sudirman. Ada tawaran antar paket tanpa label, bayarannya besar.",
    "pilihan": [
     [
      "Antar saja",
      0.45,
      {
       "teks": "Paket sampai, kamu dibayar.",
       "rp": 450_000,
       "xp": 25
      },
      {
       "teks": "Razia! Isinya barang selundupan.",
       "rp": 0,
       "penjara": 10,
       "kasus": "antar barang ilegal"
      }
     ],
     [
      "Tolak, cari kerja lain",
      0.9,
      {
       "teks": "Kamu dapat order antar makanan.",
       "rp": 90_000,
       "xp": 10
      },
      {
       "teks": "Seharian tidak dapat order.",
       "rp": 0
      }
     ]
    ]
   },
   {
    "cerita": "Kamu kena tilang karena salah jalur.",
    "pilihan": [
     [
      "Ikut sidang tilang",
      1,
      {
       "teks": "Kamu bayar denda resmi.",
       "rp": -60_000,
       "xp": 10
      },
      {
       "teks": "",
       "rp": 0
      }
     ],
     [
      "Coba suap petugas",
      0.3,
      {
       "teks": "Kamu lolos kali ini.",
       "rp": 0
      },
      {
       "teks": "Percobaan suap ketahuan.",
       "rp": 0,
       "penjara": 8,
       "kasus": "percobaan suap"
      }
     ]
    ]
   }
  ]
 },
 "bandung": {
  "nama": "Bandung",
  "tiket": 45_000,
  "adegan": [
   {
    "cerita": "Factory outlet ramai. Pemilik toko butuh bantuan jualan.",
    "pilihan": [
     [
      "Jaga toko seharian",
      0.85,
      {
       "teks": "Dagangan laris.",
       "rp": 220_000,
       "xp": 20
      },
      {
       "teks": "Toko sepi, kamu cuma dapat makan siang.",
       "rp": 20_000
      }
     ],
     [
      "Jual barang KW",
      0.4,
      {
       "teks": "Laku semua.",
       "rp": 480_000,
       "xp": 15
      },
      {
       "teks": "Digerebek petugas.",
       "rp": -100_000,
       "penjara": 10,
       "kasus": "jual barang palsu"
      }
     ]
    ]
   }
  ]
 },
 "jogja": {
  "nama": "Yogyakarta",
  "tiket": 60_000,
  "adegan": [
   {
    "cerita": "Di Malioboro ada lomba membatik.",
    "pilihan": [
     [
      "Ikut lomba",
      0.55,
      {
       "teks": "Batikmu juara.",
       "rp": 380_000,
       "xp": 40
      },
      {
       "teks": "Malamnya tumpah. Tetap dapat pengalaman.",
       "rp": 0,
       "xp": 15
      }
     ],
     [
      "Jadi pemandu wisata",
      0.85,
      {
       "teks": "Turis memberi tip.",
       "rp": 200_000,
       "xp": 20
      },
      {
       "teks": "Kamu nyasar, turis pergi.",
       "rp": 0
      }
     ]
    ]
   }
  ]
 },
 "surabaya": {
  "nama": "Surabaya",
  "tiket": 60_000,
  "adegan": [
   {
    "cerita": "Di pelabuhan Tanjung Perak ada lowongan bongkar muat.",
    "pilihan": [
     [
      "Ambil sif malam",
      0.7,
      {
       "teks": "Upah cair.",
       "rp": 330_000,
       "xp": 25
      },
      {
       "teks": "Kamu terpeleset.",
       "rp": 60_000,
       "hp": 20
      }
     ],
     [
      "Selipkan barang tanpa bea",
      0.35,
      {
       "teks": "Lolos pemeriksaan.",
       "rp": 650_000
      },
      {
       "teks": "Ketahuan Bea Cukai.",
       "rp": -150_000,
       "penjara": 12,
       "kasus": "penyelundupan"
      }
     ]
    ]
   }
  ]
 },
 "bali": {
  "nama": "Bali",
  "tiket": 110_000,
  "adegan": [
   {
    "cerita": "Ombak di Kuta sedang tinggi. Turis minta diajari surfing.",
    "pilihan": [
     [
      "Ajari surfing",
      0.65,
      {
       "teks": "Turisnya puas.",
       "rp": 520_000,
       "xp": 35
      },
      {
       "teks": "Kamu tergulung ombak.",
       "rp": 0,
       "hp": 30
      }
     ],
     [
      "Sewakan motor",
      0.85,
      {
       "teks": "Motor kembali utuh.",
       "rp": 260_000,
       "xp": 15
      },
      {
       "teks": "Motor lecet.",
       "rp": -90_000
      }
     ]
    ]
   }
  ]
 },
 "papua": {
  "nama": "Papua",
  "tiket": 200_000,
  "adegan": [
   {
    "cerita": "Kamu ikut ekspedisi di Raja Ampat.",
    "pilihan": [
     [
      "Pandu penyelaman",
      0.6,
      {
       "teks": "Ekspedisi sukses.",
       "rp": 900_000,
       "xp": 60
      },
      {
       "teks": "Cuaca buruk, kamu terluka.",
       "rp": 0,
       "hp": 35,
       "xp": 20
      }
     ],
     [
      "Ambil karang untuk dijual",
      0.3,
      {
       "teks": "Terjual, tapi alam rusak.",
       "rp": 800_000
      },
      {
       "teks": "Ditangkap patroli konservasi.",
       "rp": 0,
       "penjara": 15,
       "kasus": "merusak kawasan lindung"
      }
     ]
    ]
   }
  ]
 }
};
