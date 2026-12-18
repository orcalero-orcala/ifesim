# Garuda Indonesia IFE Simulator

Simulator independen berbasis `garuda-ife-v5.html`. Buka `index.html` langsung di browser atau sajikan folder ini sebagai situs statis. Antarmuka penumpang memakai tata letak 16:9, palet, ikon, dan font Segoe UI dari V5.

- Di layar sambutan, sentuh layar atau tekan tombol untuk masuk ke **Personalize**. Pilih bahasa dan salah satu dari tiga skin.
- Foto Welcome berganti sekitar setiap 8,5 detik. Gunakan ikon **Layar penuh** atau tombol **F** untuk beralih ke layar penuh pada browser yang mendukungnya.
- Di **Service → Cabin Comfort**, pilih **Force 16:9** atau **Fit screen**. Pilihan ini tersimpan per perangkat.
- Di **Movies**, **TV Shows**, **Music**, dan katalog anak, gunakan panah di rel, seret thumb, sentuh layar, atau gunakan roda tetikus untuk menggulir. Search dan Sort tetap tersedia di samping katalog.
- Detail judul menampilkan artwork dan informasi. Cuplikan lagu dan trailer tersedia sesuai judul. **Plug & Play** bisa memutar file lokal.

## Admin

Buka **Service → Cabin Comfort → Crew controls** pada layar penumpang untuk mendapatkan kode 6 digit. Di perangkat Admin, buka [halaman Admin](https://orcalero-orcala.github.io/ifesim/admin/), masukkan kode, lalu pilih **Approve device** pada layar penumpang. Kode berlaku selama 5 menit dan satu perangkat Admin dapat terhubung dalam satu sesi. Gunakan **Disconnect** untuk mengakhiri sesi.

Kedua perangkat memerlukan internet untuk pairing melalui PeerJS Cloud. Koneksi WebRTC dapat terhalang di jaringan yang membatasi koneksi langsung. Panel Admin pada perangkat yang sama masih bisa dibuka dengan **F2**. Untuk memperbarui data penerbangan, isi **Flight configuration** dan pilih **Apply flight**. Posisi pesawat di peta mengikuti waktu berlalu yang dimasukkan di panel.

Pairing menggunakan [PeerJS](https://peerjs.com/) dengan [lisensi MIT](assets/peerjs-LICENSE.txt).

**Randomize** mengisi draf penerbangan dengan salah satu pasangan bandara dalam [tabel rute resmi GarudaMiles](https://www.garuda-indonesia.com/static/content/dam/garuda/files/pdf/garudamiles/MilesRedemptionTable-1Apr2026.pdf). Nomor penerbangan dan penempatan pesawat hasil acak dipakai untuk simulasi. Pilih kursi pada denah **737-800 NG** atau **777-300ER** berdasarkan [armada resmi Garuda](https://www.garuda-indonesia.com/static/id/garuda-indonesia-experience/fleets/seat-map.html?lang=id&loc=id). Gunakan **Advanced flight settings** untuk mengubah data peta secara manual.

Pilih **Start announcement** untuk menjeda layar penumpang dengan tulisan “Passenger announcement in progress”. Pilih **End announcement** untuk mengembalikan layar penumpang. Aktifkan **Play a spoken announcement** jika ingin membacakan preset atau pesan melalui suara browser di perangkat Admin. Panel juga menyediakan penguncian IFE, reset ke layar sambutan, dan akses langsung ke Entertainment.

**Play safety video** memulai video keselamatan yang dilampirkan pengguna pada layar penumpang. Kontrol layar dikunci sampai video selesai. Jika browser memblokir autoplay bersuara, pemutaran dilanjutkan tanpa suara.

Panel menampilkan jumlah layar penumpang yang terhubung. **Open passenger window** membuka layar penumpang kedua bila diperlukan.

## Aset

- Foto sambutan [Kelingking Beach oleh Chainwit.](https://commons.wikimedia.org/wiki/File:Kelingking_Beach_(T-Rex_Bay)_of_Nusa_Penida,_Bali_(2025)_-_img_08.jpg) berlisensi [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Foto Personalize [The Art of the Coral Garden oleh Tilonaut](https://commons.wikimedia.org/wiki/File:The_Art_Of_The_Coral_Garden_(219415741).jpeg) berlisensi [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Foto diperkecil untuk situs.
- [Foto Welcome Borobudur oleh Pandu Adnyana](https://commons.wikimedia.org/wiki/File:Borobudur_temple_panorama.jpg) berlisensi [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/). [Foto Gunung Bromo](https://commons.wikimedia.org/wiki/File:Pemandangan_Gunung_Bromo_Pagi_Hari.jpg) berlisensi [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Foto diperkecil untuk situs.
- Logo putih memakai wordmark dan simbol sayap dari [aset SVG situs pemesanan Garuda Indonesia](https://www.garuda-indonesia.com/assets/logo-d08594b9.svg).
- Peta lokal menggunakan data garis pantai [Natural Earth](https://www.naturalearthdata.com/downloads/110m-physical-vectors/110m-land/).
- Artwork dan cuplikan menggunakan tautan sumber di halaman detail melalui IMDb, [TVmaze](https://www.tvmaze.com/api), atau Apple. Aset katalog tersebut memerlukan internet.
