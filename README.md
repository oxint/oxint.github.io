# oxint.github.io

Projelerimi yayınladığım kişisel site: **https://oxint.github.io**

Sitenin girişinde pfSense + Wazuh laboratuvarımın 3D bir modeli var. Sayfayı kaydırdıkça kamera bir saldırı denemesinin dört adımını gezer: Kali'nin bağlantı denemesi, pfSense'in engellemesi, kaydın Syslog ile Wazuh'a gitmesi ve Wazuh'un olayı kuralla eşleştirmesi. Ayrıca koyu/açık tema, TR/EN dil seçimi ve `Ctrl K` ile açılan bir komut menüsü vardır.

## Yeni proje eklemek

Proje eklemek için derleme gerekmez. İki yol var:

**1. GitHub'da herkese açık bir repo aç.** Site, hesabımdaki herkese açık repoları kendiliğinden "GitHub repolarım" listesine ekler. Fork'lar ve arşivlenmiş repolar listelenmez. Repo açıklaması (description) ve web sitesi (homepage) alanlarını doldurursan listede onlar da görünür.

**2. Öne çıkan projelere ekle.** Ayrıntılı göstermek istediğin projeleri [`projects.json`](projects.json) dosyasındaki `featured` listesine ekle. GitHub'da dosyayı açıp kalem simgesiyle düzenleyebilirsin. Listedeki ilk proje geniş kartta gösterilir.

```json
{
  "title": { "tr": "Proje adı", "en": "Project name" },
  "status": "wip",
  "summary": { "tr": "Bir iki cümlelik özet.", "en": "A one or two sentence summary." },
  "highlights": {
    "tr": ["Öne çıkan bir madde", "Bir madde daha"],
    "en": ["A highlight", "Another one"]
  },
  "flowTitle": { "tr": "Mimari", "en": "Architecture" },
  "flow": [
    { "name": "Kali Linux", "role": { "tr": "Saldırı denemesi", "en": "Attack attempt" }, "tone": "threat" },
    { "name": "Wazuh SIEM", "role": "Ubuntu Server", "tone": "alert" }
  ],
  "flowLabels": [{ "tr": "Aradaki bağlantı", "en": "The link between them" }],
  "images": [
    {
      "src": "images/proje-adi/ekran-1.png",
      "alt": { "tr": "Görselin kısa tarifi", "en": "Short description" },
      "caption": { "tr": "Büyütünce altında çıkan yazı", "en": "Caption in the viewer" }
    }
  ],
  "tags": ["Linux", "Wazuh", { "tr": "Log analizi", "en": "Log analysis" }],
  "links": [{ "label": { "tr": "Raporu oku", "en": "Read the report" }, "url": "https://..." }],
  "repo": "https://github.com/oxint/repo-adi"
}
```

- Metin alanları ya düz yazı (`"Wazuh"`) ya da iki dilli (`{ "tr": "...", "en": "..." }`) olabilir. İngilizcesini yazmazsan Türkçesi gösterilir.
- `status`: `done` (Tamamlandı) ya da `wip` (Devam ediyor).
- `images`: ekran görüntülerini repoda `images/` klasörüne yükle ve yolunu buraya yaz. Görsel varsa kartta büyütülebilir bir galeri çıkar. Görsel yoksa `flow` alanındaki akış şeması gösterilir.
- `flow`, `flowTitle` ve `flowLabels` isteğe bağlıdır. `tone` bir kutuyu renklendirir: `threat` kırmızı, `alert` kehribar. Etiket sayısı, adım sayısından bir eksik olmalı.
- `repo` doluysa projeye "Kaynak kodu" düğmesi eklenir.
- Listede görünmesini istemediğin repoları `hideRepos` içine yaz.

> JSON'da öğelerin arasına virgül koymayı ve son öğeden sonra virgül bırakmamayı unutma. Dosya bozulursa sitede "Proje listesi şu an yüklenemedi" yazar. Kontrol için: https://jsonlint.com

### Ekran görüntüsü yüklemek

1. Repoda **Add file → Upload files** ile görselleri yükle, örneğin `images/pfsense-wazuh/dashboard.png`.
2. `projects.json` içinde ilgili projenin `images` listesine ekle.

PNG, JPG ya da WebP kullan. Genişliği 1600 pikseli geçmeyen görseller sayfayı hızlı tutar.

## Metinleri ve tasarımı değiştirmek

Arayüz kodu `src/` klasöründedir ve tarayıcıya giden dosyalar `assets/js/` içine derlenir. `src/` altındaki bir dosyayı değiştirdiysen derlemeyi çalıştırıp `assets/js/` klasörünü de commit'le:

```powershell
npm install
```

```powershell
npm run build
```

- Sabit metinlerin iki dildeki hâli [`src/i18n.js`](src/i18n.js) dosyasındadır. Bir metni değiştirirken iki dildekini de güncelle. Aynı metnin Türkçesi `index.html` içinde de durur; arama motorları ve JavaScript'in yüklenmediği durumlar için onu da güncelle.
- Renkler ve yazı tipleri [`assets/css/site.css`](assets/css/site.css) dosyasının başındadır. CSS değişikliği derleme gerektirmez.
- 3D sahnenin cihazları, renkleri ve kamera durakları [`src/scene.js`](src/scene.js) içindedir.

## Bilgisayarda önizleme

```powershell
python -m http.server 8000
```

Ardından tarayıcıda `http://localhost:8000` adresini aç. `projects.json` ve modüller `file://` ile açılan sayfada çalışmaz, bu yüzden küçük bir sunucu gerekir.

## Dosyalar

| Dosya | Ne işe yarar |
|---|---|
| `index.html` | Sayfa iskeleti ve metinlerin Türkçe hâli |
| `projects.json` | Öne çıkan projeler ve ayarlar |
| `assets/css/site.css` | Görünüm, koyu ve açık tema |
| `src/main.js` | Dil, tema, kaydırma, adım adım anlatım, proje kartları, galeri, komut menüsü |
| `src/scene.js` | three.js ile laboratuvarın 3D sahnesi |
| `src/i18n.js` | Sabit metinlerin Türkçe ve İngilizce hâli |
| `assets/js/` | `npm run build` çıktısı; tarayıcı bu dosyaları yükler |

Kullanılan kütüphaneler: [three.js](https://threejs.org) (3D sahne), [GSAP](https://gsap.com) ve ScrollTrigger (kaydırmaya bağlı anlatım ve açılış animasyonu), [Lenis](https://lenis.darkroom.engineering) (yumuşak kaydırma), [esbuild](https://esbuild.github.io) (derleme).
