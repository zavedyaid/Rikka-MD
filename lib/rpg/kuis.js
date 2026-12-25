// Pertanyaan wajib sebelum membuat dokumen. Format soal: [pertanyaan, benar, salah, salah].
export const SOAL = {
  kk: [
    ["KK adalah singkatan dari…", "Kartu Keluarga", "Kartu Kependudukan", "Kartu Kerja"],
    ["KK diterbitkan oleh…", "Dinas Dukcapil", "Kantor Pajak", "Samsat"],
    ["Kalau ada anggota keluarga baru lahir, KK harus…", "Diperbarui", "Dibiarkan", "Dibuang"],
    ["Orang yang memimpin keluarga di KK disebut…", "Kepala Keluarga", "Ketua RT", "Wali Kelas"],
  ],
  ktp: [
    ["Usia wajib punya KTP-el (kalau belum menikah)…", "17 tahun", "15 tahun", "21 tahun"],
    ["NIK terdiri dari berapa digit?", "16", "12", "20"],
    ["Masa berlaku KTP-el untuk WNI…", "Seumur hidup", "5 tahun", "1 tahun"],
    ["Kalau KTP hilang, yang dibawa untuk mengurus lagi…", "Surat kehilangan dari polisi", "Kartu pelajar teman", "Struk belanja"],
  ],
  paspor: [
    ["Paspor di Indonesia diterbitkan oleh…", "Imigrasi", "Samsat", "Puskesmas"],
    ["Fungsi utama paspor…", "Identitas untuk ke luar negeri", "Bukti boleh menyetir", "Bukti bayar pajak"],
    ["Izin masuk yang diberikan negara tujuan disebut…", "Visa", "STNK", "Ijazah"],
    ["Kalau paspor hampir habis masa berlakunya sebelum berangkat…", "Perpanjang dulu", "Tetap berangkat saja", "Pinjam paspor teman"],
  ],
  skck: [
    ["SKCK diterbitkan oleh…", "Kepolisian", "Bank", "Kelurahan"],
    ["SKCK berisi keterangan tentang…", "Catatan kepolisian", "Nilai sekolah", "Riwayat belanja"],
    ["Masa berlaku SKCK…", "6 bulan", "5 tahun", "Seumur hidup"],
  ],
  rekening: [
    ["PIN ATM sebaiknya…", "Dirahasiakan", "Ditulis di kartu", "Dibagikan ke teman"],
    ["Ada yang mengaku petugas bank minta kode OTP. Kamu…", "Menolak memberikan", "Langsung memberikan", "Kirim foto kartu"],
    ["Lembaga yang menjamin simpanan di bank…", "LPS", "BPJS", "KPK"],
  ],
  sim: [
    ["Lampu lalu lintas merah artinya…", "Berhenti", "Jalan pelan", "Boleh terus kalau sepi"],
    ["Huruf P dicoret artinya…", "Dilarang parkir", "Dilarang berhenti", "Tempat parkir"],
    ["Huruf S dicoret artinya…", "Dilarang berhenti", "Dilarang parkir", "Sekolah"],
    ["Ada orang menyeberang di zebra cross. Kamu…", "Berhenti dan beri jalan", "Klakson lalu terus", "Tambah gas"],
    ["Garis ganda utuh di tengah jalan artinya…", "Dilarang menyalip melewati garis", "Boleh menyalip", "Jalur sepeda"],
    ["Saat mengantuk di perjalanan, kamu…", "Menepi dan istirahat", "Ngebut biar cepat sampai", "Main HP"],
    ["Masa berlaku SIM…", "5 tahun", "1 tahun", "Seumur hidup"],
  ],
};
const JUMLAH = 3;
const acak = (a) => a.map((x) => [Math.random(), x]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);

const soalBaru = (k) => {
  const [tanya, benar, ...salah] = SOAL[k.bank][k.urut[k.ke]];
  const opsi = acak([benar, ...salah]);
  k.benar = "abc"[opsi.indexOf(benar)];
  k.teks = `📝 *Ujian ${k.nama}* — soal ${k.ke + 1}/${k.urut.length}\n${tanya}\n\n${opsi.map((o, i) => `${"abc"[i]}. ${o}`).join("\n")}`;
};

// null = sudah lulus. Kalau belum, mulai (atau lanjutkan) kuis dan kembalikan teks soalnya.
export const mintaKuis = (r, jenis, ulang, p, bank = jenis) => {
  if (r.lulus?.[jenis]) return null;
  if (r.kuis?.jenis !== jenis) {
    r.kuis = { jenis, bank, ulang, ke: 0, nama: jenis.toUpperCase().replace("-", " "), urut: acak(SOAL[bank].map((_, i) => i)).slice(0, JUMLAH) };
    soalBaru(r.kuis);
  }
  return `${r.kuis.teks}\n\nJawab: *${p}jawab a* / *b* / *c*`;
};
export const pakaiKuis = (r, jenis) => { delete r.lulus?.[jenis]; };

export const jawabKuis = (r, pilihan, p) => {
  const k = r.kuis;
  if (!k) return "Tidak ada ujian yang sedang berjalan.";
  if (!["a", "b", "c"].includes(pilihan)) return `Jawab dengan *${p}jawab a*, *b*, atau *c*.\n\n${k.teks}`;
  if (pilihan !== k.benar) {
    delete r.kuis;
    return `❌ Salah, ujian ${k.nama} gagal. Coba lagi: *${p}${k.ulang}*`;
  }
  k.ke += 1;
  if (k.ke < k.urut.length) { soalBaru(k); return `✅ Benar!\n\n${k.teks}\n\nJawab: *${p}jawab a* / *b* / *c*`; }
  (r.lulus ??= {})[k.jenis] = true;
  delete r.kuis;
  return `🎉 Lulus ujian ${k.nama}! Lanjutkan: *${p}${k.ulang}*`;
};
