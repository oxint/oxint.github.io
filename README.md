# oxint.github.io

Projelerimi yayınladığım kişisel site: **https://oxint.github.io**

Site düz HTML, CSS ve JavaScript'ten oluşur; derleme adımı yoktur. GitHub Pages `main` dalını doğrudan yayınlar, bir değişikliği kaydettikten yaklaşık bir dakika sonra site güncellenir.

## Yeni proje eklemek

İki yol var:

**1. GitHub'da herkese açık bir repo aç.** Site, GitHub hesabımdaki herkese açık repoları kendiliğinden "GitHub'daki diğer repolarım" listesine ekler. Fork'lar ve arşivlenmiş repolar listelenmez. Repo açıklaması (description) ve web sitesi (homepage) alanını doldurursan listede onlar da görünür.

**2. Öne çıkan projelere ekle.** Daha ayrıntılı göstermek istediğin projeleri [`projects.json`](projects.json) dosyasındaki `featured` listesine ekle. GitHub'da dosyayı açıp kalem simgesiyle düzenleyebilirsin. Örnek:

```json
{
  "title": "Proje adı",
  "status": "Devam ediyor",
  "summary": "Projenin ne yaptığını anlatan bir iki cümle.",
  "flow": [
    { "name": "Kaynak", "role": "Ne yaptığı" },
    { "name": "Hedef", "role": "Ne yaptığı" }
  ],
  "flowLabels": ["Aradaki bağlantı"],
  "highlights": ["Öne çıkan bir madde", "Bir madde daha"],
  "tags": ["Linux", "Wazuh"],
  "links": [{ "label": "Raporu oku", "url": "https://..." }],
  "repo": "oxint/repo-adi"
}
```

- `status`: `Tamamlandı` düz çerçeveyle, `Devam ediyor` kesik çizgili çerçeveyle gösterilir.
- `flow` ve `flowLabels` isteğe bağlıdır; laboratuvar topolojisi gibi bir akışı şema olarak çizer. Etiket sayısı, adım sayısından bir eksik olmalı.
- `repo` doluysa projeye "Kaynak kodu GitHub'da" bağlantısı eklenir ve o repo alttaki listede ikinci kez gösterilmez.
- Listede görünmesini istemediğin repoları `hideRepos` içine yaz.

> JSON'da her öğenin arasına virgül koymayı ve son öğeden sonra virgül bırakmamayı unutma. Dosya bozulursa sitede "Proje listesi şu an yüklenemedi" yazar. Kontrol için: https://jsonlint.com

## Bilgisayarda önizleme

```powershell
python -m http.server 8000
```

Ardından tarayıcıda `http://localhost:8000` adresini aç. `projects.json` dosyası `file://` ile açılan sayfada okunamaz, bu yüzden küçük bir sunucu gerekir.

## Dosyalar

| Dosya | Ne işe yarar |
|---|---|
| `index.html` | Sayfanın içeriği: üst bölüm, hakkımda, sertifikalar, iletişim |
| `projects.json` | Öne çıkan projeler ve ayarlar |
| `app.js` | Projeleri ve GitHub repolarını sayfaya yerleştirir |
| `style.css` | Görünüm |
