# oxint.github.io

Projelerimi yayınladığım kişisel site: **https://oxint.github.io**

Site düz HTML, CSS ve JavaScript'ten oluşur; derleme adımı yoktur. GitHub Pages `main` dalını doğrudan yayınlar. Bir değişikliği kaydettikten yaklaşık bir dakika sonra site güncellenir.

Sitede koyu/açık tema düğmesi ve TR/EN dil seçimi vardır. Ziyaretçinin seçimi tarayıcısında hatırlanır.

## Yeni proje eklemek

İki yol var:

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
  "flow": [
    { "name": "Kaynak", "role": { "tr": "Ne yaptığı", "en": "What it does" } },
    { "name": "Hedef", "role": { "tr": "Ne yaptığı", "en": "What it does" } }
  ],
  "flowLabels": [{ "tr": "Aradaki bağlantı", "en": "The link between them" }],
  "images": [
    {
      "src": "images/proje-adi/ekran-1.png",
      "alt": { "tr": "Görselin kısa tarifi", "en": "Short description" },
      "caption": { "tr": "Görselin altında çıkan yazı", "en": "Caption under the image" }
    }
  ],
  "tags": ["Linux", "Wazuh", { "tr": "Log analizi", "en": "Log analysis" }],
  "links": [{ "label": { "tr": "Raporu oku", "en": "Read the report" }, "url": "https://..." }],
  "repo": "oxint/repo-adi"
}
```

- Metin alanları ya düz yazı (`"Wazuh"`) ya da iki dilli (`{ "tr": "...", "en": "..." }`) olabilir. İngilizcesini yazmazsan Türkçesi gösterilir.
- `status`: `done` (Tamamlandı, düz çerçeve) ya da `wip` (Devam ediyor, kesik çizgili çerçeve).
- `images`: ekran görüntülerini repoda `images/` klasörüne yükle ve yolunu buraya yaz. Görsel varsa kartta büyütülebilir bir galeri çıkar. Görsel yoksa `flow` alanındaki akış şeması gösterilir.
- `flow` ve `flowLabels` isteğe bağlıdır. Etiket sayısı, adım sayısından bir eksik olmalı.
- `repo` doluysa projeye "Kaynak kodu GitHub'da" bağlantısı eklenir ve o repo alttaki listede ikinci kez gösterilmez.
- Listede görünmesini istemediğin repoları `hideRepos` içine yaz.

> JSON'da öğelerin arasına virgül koymayı ve son öğeden sonra virgül bırakmamayı unutma. Dosya bozulursa sitede "Proje listesi şu an yüklenemedi" yazar. Kontrol için: https://jsonlint.com

### Ekran görüntüsü yüklemek

1. Repoda **Add file → Upload files** ile görselleri yükle, örneğin `images/pfsense-wazuh/dashboard.png`.
2. `projects.json` içinde ilgili projenin `images` listesine ekle.

PNG, JPG ya da WebP kullan. Genişliği 1600 pikseli geçmeyen görseller sayfayı hızlı tutar.

## Sabit metinler

Başlık, hakkımda, sertifikalar gibi sabit metinlerin iki dildeki hâli [`i18n.js`](i18n.js) dosyasında durur. Bir metni değiştirirken iki dildekini de güncelle.

## Bilgisayarda önizleme

```powershell
python -m http.server 8000
```

Ardından tarayıcıda `http://localhost:8000` adresini aç. `projects.json` dosyası `file://` ile açılan sayfada okunamaz, bu yüzden küçük bir sunucu gerekir.

## Dosyalar

| Dosya | Ne işe yarar |
|---|---|
| `index.html` | Sayfa iskeleti |
| `projects.json` | Öne çıkan projeler ve ayarlar |
| `i18n.js` | Sabit metinlerin Türkçe ve İngilizce hâli |
| `app.js` | Dil, tema, proje kartları, galeri ve GitHub repoları |
| `map.js` | Giriş bölümündeki laboratuvar haritası ve olay akışı |
| `style.css` | Görünüm, koyu ve açık tema |
