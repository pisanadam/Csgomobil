# Taktik Ops: Kum Vadisi

Mobilde ve masaüstünde tarayıcıda oynanan, 5v5 bomba kurma / imha modlu taktik nişancı oyunu (HTML + Three.js). Kurulum gerektirmez.

## Çalıştırma
- `index.html` dosyasını tarayıcıda aç, ya da klasörü bir statik sunucuyla yayınla (ör. `python3 -m http.server`) ve telefondan aç.
- GitHub Pages ile de yayınlanabilir.

## Özellikler
- 4 harita: Kum Vadisi, Liman, Karlı Üs, Eski Kasaba (+ rastgele)
- Modlar: Rekabetçi (bomba kurma/imha) ve Ölüm Kalım (herkes herkese karşı, yeniden doğma, ücretsiz satın alma, 3/5/10 dk)
- Raunt sistemi: hazırlık süresi, satın alma süresi, 1:55 raunt, 40 sn bomba sayacı, devre arasında taraf değişimi
- Ekonomi: başlangıç $800, öldürme ödülleri silaha göre, kazanma/kaybetme bonusları, kayıp serisi
- 30+ silah: tabancalar, SMG'ler, pompalılar, makineli tüfekler, tüfekler, sürgülü ve otomatik keskin nişancı tüfekleri; susturucu tak/çıkar ve 3'lü seri atış modları
- Her botun kendine özel Türkçe/İngilizce şarkısı (Apple Music 30 sn önizleme); bot raundun oyuncusu olunca çalar, şarkılar bir kez indirilip cihazda saklanır (internetsiz çalar)
- Raunt bittikten sonra (bomba imha edilince vb.) da yerden silah alma
- Fare hassasiyeti CS2 ölçüsünde (0.022°/birim); varsayılan 5.73 (önceki oyunla aynı his), rakam kutusuyla 0,01 hassasiyetle ayar, DPI/eDPI göstergesi
- Ctrl ile eğilirken sekmenin kapanmasına karşı: tam ekranda klavye kilidi, kapatma onayı, Ctrl kısayollarını engelleme, eğilme tuşu seçimi
- Aynı raunt satın alınan eşyayı tam fiyata geri satma (alım süresi içinde, "Son alımı geri al")
- Müzik kataloğu: her dilden 137 popüler şarkı (Türkçe, İngilizce, İspanyolca, Korece, Fransızca, Almanca, İtalyanca, Arapça, Hintçe, Japonca...)
- Yüklenen şarkıdan çalınacak bölümü seçme (dalga formu, başlangıç ve süre)
- Daha hareketli botlar: köşeden kafa uzatma, sağa-sola sallanma, devriye, hızlı baskın/sahte saldırı stratejileri, sürünerek ilerleme, kovalama
- CS2 tarzı sabit tarama (sprey) desenleri (AK-47: yukarı, sola, sağa, sola); silaha özel desenler
- Gerçek ses kayıtları (hepsi CC0, kaynaklar [SESLER.md](SESLER.md)): silaha göre yakın ve uzak atış, şarjör, malzemeye göre ayak sesi, patlama; mesafe gecikmesi, duvar arkası boğuklaşma, ortama göre yankı, kulaklıkta 3B yön; müzik çalarken oyun sesleri kapanır, yalnızca müzik duyulur
- Doku stili: Gerçekçi (varsayılan; kabartma, yansıma, ayrıntılı binalar ve silahlar), Modern veya Retro. Hepsi Düşük/Orta/Yüksek grafikte çalışır
- Hazır müzik kataloğu (57 şarkı): ayarlardan dinle ve raundun oyuncusu müziği olarak seç
- Tam ekran düğmesi (menü, duraklatma ve oyun içi; bilgisayarda F tuşu)
- 🎯 Nişan Antrenmanı modu: Grid Shot, Flick, Tracking, Hareketli Manken; süre/boyut/hız ayarı, rekor kaydı
- MP4 yükleyince sesi MP3'e çevirme; Apple Music (iTunes arama servisi) üzerinden şarkı arayıp 30 saniyelik önizlemeyi seçme
- Ayrıntılı silah modelleri, skin atölyesi (hazır desenler + 3D model üzerinde çizim), Raundun Oyuncusu ve yüklenebilir müzik, takım başına bot zorluğu
- Telsiz komutları (botlar uyar), gece görüşü, klasik (kehribar) arayüz, sunucu ayarları (para, süreler)
- Ekipman: kevlar, kask, imha kiti; HE, flaş, sis, molotof/yangın bombası
- Sabit sprey desenleri, hareket isabetsizliği, kafa vuruşu 4x, zırh delme, mesafeye göre hasar düşüşü, tahta kasalardan mermi geçirme
- Botlar: tepki süresi, nişan hızı, sprey kontrolü, karşı-strafe, takım taktikleri (site seçimi, rotasyon, bomba kurma/imha, kurtarma), el bombası kullanımı, ekonomiye göre satın alma
- Ayarlar: nişan yardımı (kapalı/düşük/orta/yüksek), otomatik ateş, bot zorluğu, takım boyutu, maç uzunluğu, hassasiyet, FOV, nişangah, grafik kalitesi, tuş boyutu/opaklığı
- Mobil kontroller: kayan joystick, bakış alanı, ateş tuşundan nişan alma, sol ateş tuşu

## Masaüstü kontroller
WASD hareket, fare nişan/ateş, sağ tık dürbün, Boşluk zıpla, Ctrl/C eğil, Shift yürü, R doldur, E kur/imha/al, G bırak, B satın al, 1-5 silahlar, Q son silah, Tab skor, Esc menü.
- CS2 tarzı skin sistemi: envanter, 3 kasa (nadirlik oranlı, açılış animasyonu), aşınma (float), StatTrak™, jeton ekonomisi; kuşanılan skin arkadaşlarda da görünür.
- Çok oyunculu: ara değerleme (akıcı hareket), nabız/ping göstergesi, bağlantı kopma algılama, TURN yedeği.
- Silah Yarışı modu (14 silahlık merdiven, son silah bıçak), ölüm kamerası, yazılı sohbet (Y/U), sesli sohbet (bas-konuş V, takım içi).
- Yetkili (oda yöneticisi) sistemi: herkesin gördüğü 🛡 rozeti, F3 paneli — oyuncu atma, susturma, raundu yeniden başlatma, canlı bot zorluğu (hile değil, oda yönetimi).
- Yeni karakter modelleri (CS2 tarzı): kask, balaklava, gözlük, plaka taşıyıcı yelek, şarjör cepleri, dizlik, eldiven, bot; ayarlarda Karakter Detayı: Basit / Orta / Yüksek. Birinci şahıs kollar da yenilendi.
