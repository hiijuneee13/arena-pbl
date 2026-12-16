// Modul peta kampus (Leaflet + data PostGIS dari backend) untuk memilih gedung secara visual di langkah 3 form pengajuan.
const PetaReservasi = (() => {
  // State peta: map = objek Leaflet; layerGedung = lapisan poligon gedung; dataFiturTerakhir = data gedung terakhir dari server; gedungTerpilihId = gedung yang disorot.
  let map = null;
  let layerGedung = null;
  let dataFiturTerakhir = [];
  let gedungTerpilihId = null;

  // Alamat dasar backend, menyesuaikan lokasi halaman (di dalam /pages/ atau bukan).
  const baseBackend = window.location.pathname.includes('/pages/')
    ? '../../backend'
    : '../backend';

  // Buat peta di elemen #peta-kampus (sekali saja) dan pasang ubin OpenStreetMap; titik pusat diset ke area kampus.
  function init() {
    const container = document.getElementById('peta-kampus');
    if (!container || map) return;

    map = L.map('peta-kampus').setView([-7.9455, 112.6156], 16);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap'
    }).addTo(map);
  }

  // Hitung ulang ukuran peta (diperlukan karena peta awalnya berada di panel yang tersembunyi).
  function refreshUkuran() {
    if (!map) init();
    if (map) {
      setTimeout(() => map.invalidateSize(), 150);
    }
  }

  // Ambil status ketersediaan gedung pada rentang waktu tertentu dari server lalu gambar ulang peta.
  async function muatData(waktuMulai, waktuSelesai) {
    if (!map) init();
    if (!map) return;

    try {
      const params = new URLSearchParams({
        waktu_mulai: waktuMulai,
        waktu_selesai: waktuSelesai
      });

      const res = await fetch(`${baseBackend}/api/reservasi/get_peta_gedung.php?${params}`);
      const json = await res.json();
      // Abaikan hasil bila server melaporkan gagal.
      if (!json.success) return;

      dataFiturTerakhir = json.features || [];
      renderLayer();
    } catch (err) {
      console.error('Gagal memuat peta gedung:', err);
    }
  }

  function renderLayer() {
    if (!map) return;
    if (layerGedung) map.removeLayer(layerGedung);

    // Gabungkan poligon bertumpuk (misal Gedung Sipil id 1 & 2) dalam satu popup
    const grupTapak = new Map();
    dataFiturTerakhir.forEach((f) => {
      const key = JSON.stringify(f.geometry.coordinates);
      if (!grupTapak.has(key)) {
        grupTapak.set(key, { type: 'Feature', geometry: f.geometry, daftarGedung: [] });
      }
      grupTapak.get(key).daftarGedung.push(f.properties);
    });

    // Gambar poligon gedung ke peta: biru = terpilih, hijau = ada ruangan tersedia, merah = penuh pada jam itu.
    layerGedung = L.geoJSON(
      { type: 'FeatureCollection', features: Array.from(grupTapak.values()) },
      {
        // Warna poligon berdasarkan status: terpilih, tersedia, atau penuh.
        style: (feature) => {
          const isSelected = feature.daftarGedung.some((g) => g.gedung_id === gedungTerpilihId);
          const adaTersedia = feature.daftarGedung.some((g) => g.status === 'tersedia');

          if (isSelected) {
            return { color: '#1d4ed8', fillColor: '#2563eb', weight: 3, fillOpacity: 0.45 };
          }
          return adaTersedia
            ? { color: '#15803d', fillColor: '#16a34a', weight: 2, fillOpacity: 0.35 }
            : { color: '#b91c1c', fillColor: '#dc2626', weight: 2, fillOpacity: 0.35 };
        },
        // Popup tiap poligon: nama gedung, status ketersediaan, dan tombol "Pilih Lokasi Ini" (atau "Tetap Pilih Lokasi" bila penuh).
        onEachFeature: (feature, layer) => {
          const htmlPopup = feature.daftarGedung.map((g) => {
            const tersedia = g.status === 'tersedia';
            const warnaStatus = tersedia ? '#16a34a' : '#dc2626';
            const teksStatus = tersedia
              ? `Tersedia (${g.ruangan_tersedia}/${g.total_ruangan} unit)`
              : 'Penuh pada jam ini';

            return `
              <div style="min-width:190px; padding:6px 0; border-bottom:1px solid #e2e8f0;">
                <div style="font-weight:700; color:#0f172a; margin-bottom:2px;">${g.nama_gedung}</div>
                <div style="font-size:12px; color:${warnaStatus}; font-weight:600; margin-bottom:6px;">${teksStatus}</div>
                <button type="button"
                  onclick="PetaReservasi.pilihDariPeta(${g.gedung_id})"
                  style="width:100%; padding:5px 10px; border:none; border-radius:6px; background:${tersedia ? '#2563eb' : '#64748b'}; color:#fff; font-size:12px; cursor:pointer;">
                  ${tersedia ? 'Pilih Lokasi Ini' : 'Tetap Pilih Lokasi'}
                </button>
              </div>
            `;
          }).join('');

          layer.bindPopup(`<div style="margin:-4px 0;">${htmlPopup}</div>`);
        }
      }
    ).addTo(map);
  }

  // Dipanggil dari tombol di popup: teruskan pilihan ke form (window.pilihGedungDariPeta), sorot gedung, tutup popup.
  function pilihDariPeta(gedungId) {
    if (typeof window.pilihGedungDariPeta === 'function') {
      window.pilihGedungDariPeta(gedungId);
    }
    sorotGedung(gedungId);
    if (map) map.closePopup();
  }

  // Sorot gedung terpilih dan arahkan peta ke lokasinya dengan animasi.
  function sorotGedung(gedungId) {
    gedungTerpilihId = gedungId || null;
    renderLayer();

    if (!gedungId || !map) return;
    const target = dataFiturTerakhir.find((f) => f.properties.gedung_id === gedungId);
    if (target) {
      map.flyTo([target.properties.lat, target.properties.lng], 17, { duration: 0.6 });
    }
  }

  return { init, refreshUkuran, muatData, pilihDariPeta, sorotGedung };
})();

// Inisialisasi peta setelah halaman selesai dimuat.
document.addEventListener('DOMContentLoaded', () => {
  PetaReservasi.init();
});