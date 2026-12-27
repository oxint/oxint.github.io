# oxint.github.io

Projelerimi yayınladığım kişisel site: **https://oxint.github.io**

Sitenin girişinde pfSense + Wazuh laboratuvarımın 3D bir modeli var. Sayfayı kaydırdıkça kamera bir saldırı denemesinin dört adımını gezer: Kali'nin bağlantı denemesi, pfSense'in engellemesi, kaydın Syslog ile Wazuh'a gitmesi ve Wazuh'un olayı kuralla eşleştirmesi. Ayrıca koyu/açık tema, TR/EN dil seçimi ve `Ctrl K` ile açılan bir komut menüsü vardır.

**Projeler sayfası** (`/projeler/`) bütün projeleri bir arada gösterir. Sahne, karanlık bir operasyon odasıdır: önde bir sistem dolabı (rack), arkada ağ haritası, operasyon listesi ve terminal gösteren bir ekran duvarı, yanda monitörlü bir masa. Dolabın en üstünde patch panel ve switch, en altında UPS durur; her proje bu dolaba takılı 2U'luk bir cihazdır ve ön ekranında projenin adı yazar. Sıradaki proje için bir boş yuva bırakılır. Oda varsayılan olarak nötr renktedir. Bir cihazın üstüne gelince (ya da aşağı kaydırınca sırası gelen cihaz) kızaktan dışarı kayar ve kırmızıya döner; duvardaki harita ve masadaki monitör de o projeyi hedef olarak gösterir. Soldaki `rack status` listesinden ya da doğrudan dolaptaki cihaza tıklayarak projeye geçilir. Yeni proje eklenince dolap kendiliğinden bir cihaz uzar. Bir projeye tıklayınca kendi sayfası açılır (`/projeler/?p=proje-kimligi`). O sayfada projenin akışı 3D cihazlarla kurulur ve adımlar ana sayfadaki gibi kaydırdıkça anlatılır. İki sahne de `projects.json` dosyasından üretilir, bu yüzden yeni proje için kod yazmak gerekmez.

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

### Projenin kendi sayfası

Her öne çıkan proje, Projeler sayfasında ve kendi sayfasında otomatik olarak görünür. Şu alanlar sayfayı zenginleştirir, hepsi isteğe bağlıdır:

```json
{
  "id": "pfsense-wazuh-lab",
  "team": "purple",
  "short": { "tr": "pfSense + Wazuh lab", "en": "pfSense + Wazuh lab" },
  "stepsTitle": { "tr": "Laboratuvarı nasıl kurdum", "en": "How I built the lab" },
  "stepsLede": { "tr": "Adımların üstündeki kısa açıklama.", "en": "A short intro above the steps." },
  "steps": [
    {
      "tag": { "tr": "Deneme", "en": "Attempt" },
      "tone": "threat",
      "focus": [0, 1],
      "title": { "tr": "Adımın başlığı", "en": "Step title" },
      "text": { "tr": "Adımda ne yaptığını anlatan birkaç cümle.", "en": "A few sentences about the step." },
      "code": {
        "icon": ">_",
        "title": "Kali terminali",
        "body": "{prompt:kali@lab:~$} curl -m 5 http://192.168.1.10:{key:8080}\n{err:curl: (28) Connection timed out}"
      }
    }
  ]
}
```

- `id`: sayfanın adresidir (`/projeler/?p=pfsense-wazuh-lab`). Yazmazsan başlıktan üretilir, ama başlığı değiştirince adres de değişir. Bu yüzden bir kez yazıp sabit bırakmak iyidir.
- `team`: projenin takım rengi. Arşivde cihazın yan şeridinde, proje sayfasında ise cihazlarda ve vurgularda kullanılır. `red` (kırmızı, saldırı: sızma testi, CTF, web güvenliği), `orange` (turuncu, farkındalık: oltalama eğitimi, güvenli kod eğitimi), `yellow` (sarı, inşa: güvenli yazılım ve sistem geliştirme), `green` (yeşil, otomasyon: DevSecOps, loglama altyapısı, otomatik yanıt), `blue` (mavi, savunma: SOC, SIEM, olay müdahalesi, adli bilişim), `purple` (mor, saldırıyı tekrarlayıp tespiti doğrulamak) ya da `white` (beyaz, yönetişim: risk, uyum, politika). Türkçe adlar da olur: `"mavi"`, `"mor"`, `"kirmizi"`… Yazmazsan akışta hem saldırgan hem alarm varsa mor, yoksa mavi sayılır.
- `short`: 3D sahnedeki etiketlerde kullanılan kısa ad.
- `steps`: adım adım anlatım. Yazmazsan adımlar `flow` listesinden kendiliğinden üretilir. `focus`, kameranın o adımda bakacağı cihazların `flow` içindeki sırasıdır (ilk cihaz `0`). `tone`: `threat` kırmızı, `alert` kehribar.
- `code` (isteğe bağlı): adım kartındaki kod kutusu. `icon`, başlığın önündeki kısa simgedir: terminal için `>_`, ayar dosyası için `#`, kod için `</>`. `body` içinde satır sonu için `\n` yaz. Renklendirmek için: `{prompt:…}`, `{key:…}`, `{str:…}`, `{err:…}`, `{alert:…}`, `{hl:…}`, `{tag:…}`, `{dim:…}`. `body` da iki dilli olabilir.
- `stepsNote`: adımların altına küçük bir not ekler (örneğin "Bu proje devam ediyor").
- `phases` (isteğe bağlı): projeyi aşamalara ayırır. Her aşamanın `id`, `title`, `status` (`done` ya da `wip`) ve isteğe bağlı `text` alanı olur; adımlar `"phase": "alarm"` gibi bir alanla aşamasına bağlanır. Arşiv kartında ve proje sayfasının girişinde aşamalar durumlarıyla listelenir, anlatımda her aşamanın başına bir başlık kartı gelir. Devam eden aşamanın adımları alt çubukta turuncu numarayla gösterilir. Bir aşamaya doğrudan bağlantı verilebilir: `/projeler/?p=pfsense-wazuh-lab#alarm`.
- `aliases` (isteğe bağlı): projenin eski adresleri. İki projeyi birleştirince eskisinin kimliğini buraya yaz; eski bağlantılar yeni projeye gider.
- 3D cihazın biçimi adından ya da görevinden tahmin edilir: Kali/saldırgan bir dizüstü, pfSense/firewall bir güvenlik duvarı, Wazuh/SIEM bir kule, "log/kayıt" kâğıt yığını, "decoder/kural" altıgen bir prizma, "response/yanıt" bir sekizyüzlü olur. Diğer alanlar için de cihazlar var: Burp/OWASP/web uygulaması bir tarayıcı penceresi, VPN/TLS/kripto bir asma kilit, adli bilişim/Volatility bir disk ve büyüteç, zararlı yazılım/tersine mühendislik dikenli bir küre, bulut/Docker/AWS bir bulut, OSINT/Shodan/DNS bir dünya küresi, kullanıcı/oltalama bir insan ve e-posta, IoT/firmware/SCADA bir devre kartı olur. Tahmin yanlışsa `flow` içindeki cihaza `"kind"` ekle: `attacker`, `firewall`, `server`, `siem`, `log`, `rule`, `action`, `web`, `lock`, `disk`, `bug`, `cloud`, `globe`, `user` ya da `chip`.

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
- Ana sayfadaki 3D sahnenin cihazları, renkleri ve kamera durakları [`src/scene.js`](src/scene.js) içindedir. Projeler sayfasının sahnesi [`src/topo.js`](src/topo.js) dosyasındadır.

## Bilgisayarda önizleme

```powershell
python -m http.server 8000
```

Ardından tarayıcıda `http://localhost:8000` adresini aç. Projeler sayfası `http://localhost:8000/projeler/` adresindedir. `projects.json` ve modüller `file://` ile açılan sayfada çalışmaz, bu yüzden küçük bir sunucu gerekir.

## Dosyalar

| Dosya | Ne işe yarar |
|---|---|
| `index.html` | Sayfa iskeleti ve metinlerin Türkçe hâli |
| `projeler/index.html` | Projeler sayfası ve proje sayfalarının iskeleti |
| `projects.json` | Öne çıkan projeler ve ayarlar |
| `assets/css/site.css` | Görünüm, koyu ve açık tema |
| `src/main.js` | Dil, tema, kaydırma, adım adım anlatım, proje kartları, galeri, komut menüsü |
| `src/scene.js` | three.js ile laboratuvarın 3D sahnesi |
| `src/projeler.js` | Projeler arşivi, proje sayfaları, sayfalar arası geçiş |
| `src/topo.js` | `projects.json` verisinden üretilen 3D sistem dolabı ve cihaz akışları |
| `assets/css/projeler.css` | Projeler sayfasına özel görünüm |
| `src/i18n.js` | Sabit metinlerin Türkçe ve İngilizce hâli |
| `assets/js/` | `npm run build` çıktısı; tarayıcı bu dosyaları yükler |

Kullanılan kütüphaneler: [three.js](https://threejs.org) (3D sahne), [GSAP](https://gsap.com) ve ScrollTrigger (kaydırmaya bağlı anlatım ve açılış animasyonu), [Lenis](https://lenis.darkroom.engineering) (yumuşak kaydırma), [esbuild](https://esbuild.github.io) (derleme).
