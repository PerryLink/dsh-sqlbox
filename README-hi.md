<div align="center">

# dsh-sqlbox

**DeepSeek Harness के लिए रीड-ओनली-फर्स्ट मल्टी-डेटाबेस SQL वर्कबेंच प्लगइन**

`v0.1.3` · `DSH >=0.3.0-rc.4 <0.5.0-0` · `Node ^24.22.3 || >=26.13.1` · `Zero Native Deps` · `Apache-2.0`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · **हिन्दी** · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

<!-- automd:compat -->
DSH `>=0.3.0-rc.4 <0.4.0-0 || >=0.4.0-alpha.1 <0.5.0-0` (`0.4.1-alpha.1` PTC डिफ़ॉल्ट मोड के अनुकूल) · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · Cordis ID `perrylink-sql-workbench` · Zero native deps
<!-- /automd:compat -->

## समस्या और उद्देश्य

एजेंट को सीधे डेटाबेस चलाने देने से दो बड़े जोखिम पैदा होते हैं: अनजाने में डेटा बदलना या `ATTACH DATABASE` / `COPY ... TO PROGRAM` / सेमीकोलन स्टैकिंग से रीड-ओनली बाईपास होना, तथा प्लेनटेक्स्ट कनेक्शन स्ट्रिंग या हज़ारों पंक्तियाँ मॉडल कॉन्टेक्स्ट में लीक होना। `dsh-sqlbox` (Cordis ID `perrylink-sql-workbench`) Node 24 के बिल्ट-इन `node:sqlite` और PostgreSQL / MySQL / ClickHouse / DuckDB के लिए शुद्ध JS एडाप्टर कॉन्ट्रैक्ट्स के साथ **रीड-ओनली-फर्स्ट SQL वर्कबेंच** प्रदान करता है।

- **शून्य नेटिव कंपाइलेशन**: लोकल SQLite सीधे Node 24 `node:sqlite` पर चलता है—न C++ टूलचेन चाहिए, न `dsh-keyseam`।
- **3-स्तरीय SQL एंटी-बाईपास गार्ड**: लेक्सिकल प्री-चेक + `tools/pre-execute` हुक + वैकल्पिक राइट मोड के लिए फेल-क्लोज्ड `ctx.approval`।
- **शून्य प्लेनटेक्स्ट सीक्रेट्स और सीमित आउटपुट**: रिमोट क्रेडेंशियल `dsh-keyseam` (`perrylinkSecret`) से होस्ट मेमोरी में इंजेक्ट होते हैं और कनेक्शन स्ट्रिंग ऑटो-रिडैक्ट होती है; `sql_query` डिफ़ॉल्ट रूप से `LIMIT 200` जोड़ता है और `sql_export_csv` बड़े परिणाम डिस्क पर स्ट्रीम कर केवल 10 पंक्तियाँ दिखाता है।

## आर्किटेक्चर और डेटा प्रवाह

1. **कनेक्शन और क्रेडेंशियल आइसोलेशन**: लोकल SQLite या शुद्ध JS रिमोट एडाप्टर (`./contracts` से विस्तार योग्य) लोड करता है; रिमोट क्रेडेंशियल होस्ट मेमोरी में `dsh-keyseam` के ज़रिए हल होते हैं।
2. **लेयर 1 लेक्सिकल प्री-चेक**: `COPY ... TO PROGRAM`, `INTO OUTFILE`, `ATTACH DATABASE`, `LOAD_EXTENSION`, `;` स्टैक्ड स्टेटमेंट्स और रीड-ओनली मोड में राइट कीवर्ड्स को स्टैटिक रूप से ब्लॉक करता है।
3. **लेयर 2 व 3 निष्पादन गेट्स**: `tools/pre-execute` कनेक्शन मोड व स्टेटमेंट प्रकार की पुनर्जाँच करता है; `readOnly: false` होने पर भी हर राइट क्वेरी के लिए फेल-क्लोज्ड `ctx.approval` अनिवार्य है।
4. **सीमित क्वेरी और स्ट्रीमिंग एक्सपोर्ट**: `LIMIT` न होने पर `defaultLimit` (`200`) जुड़ता है; `sql_export_csv` परिणाम को लोकल CSV में स्ट्रीम कर केवल पहली 10 पंक्तियाँ चैट में लौटाता है।

## त्वरित शुरुआत

### 1. इंस्टॉलेशन

```bash
dsh plugin --profile <name> add dsh-sqlbox
```

### 2. `cordis.patch.yml` कॉन्फ़िगर व सत्यापित करें

```yaml
- insert:
    - id: perrylink-sql-workbench
      name: dsh-sqlbox
      config:
        enabled: true
        readOnly: true
        defaultLimit: 200
```

```powershell
dsh --profile <name> --dump-config | Select-String 'perrylink-sql-workbench'
```

### 3. इंस्टॉल के बाद पहला प्रॉम्प्ट

प्रोफ़ाइल पुनः प्रारंभ करने के बाद चैट में आज़माएँ:
> `sql_list_connections` से उपलब्ध डेटाबेस कनेक्शन सूचीबद्ध करें और `sql_inspect_schema` से पहले डेटाबेस का स्कीमा देखें।

अनइंस्टॉल: `dsh plugin --profile <name> remove dsh-sqlbox`।

## मुख्य क्षमताएँ और सुरक्षा सीमाएँ

| टूल | एक्सेस / जोखिम | सुरक्षा तंत्र और उपयोग |
| :--- | :--- | :--- |
| `sql_list_connections` | रीड-ओनली | कॉन्फ़िगर किए गए DB कनेक्शन और डायलेक्ट सूचीबद्ध करता है (कनेक्शन स्ट्रिंग रिडैक्टेड) |
| `sql_inspect_schema` | रीड-ओनली | टेबल, कॉलम, प्राइमरी की और इंडेक्स संरचना की जाँच |
| `sql_query` | रीड-ओनली फर्स्ट / स्वीकृत राइट | ऑटो `LIMIT 200` के साथ SQL चलाता है; रीड-ओनली में राइट्स ब्लॉक |
| `sql_explain` | रीड-ओनली | धीमी क्वेरी निदान के लिए क्वेरी निष्पादन योजना प्राप्त करता है |
| `sql_export_csv` | रीड-ओनली क्वेरी + लोकल स्ट्रीम राइट | बड़े परिणाम CSV में स्ट्रीम कर चैट में 10 पंक्तियों का सैंपल लौटाता है |

- **लोकल SQLite के लिए `dsh-keyseam` आवश्यक नहीं**: पासवर्ड वाले PostgreSQL / MySQL / ClickHouse के लिए पहले `dsh-keyseam` में हैंडल पंजीकृत करें।
- **पूर्ण संदर्भ**: [docs/configuration.md](docs/configuration.md) और [docs/family.md](docs/family.md) देखें।

## कॉन्फ़िगरेशन

| कुंजी | प्रकार | डिफ़ॉल्ट | विवरण |
| :--- | :--- | :--- | :--- |
| `enabled` | `boolean` | `true` | SQL वर्कबेंच टूलसेट सक्षम या अक्षम करें |
| `readOnly` | `boolean` | `true` | डिफ़ॉल्ट रीड-ओनली मोड (`false` पर भी राइट्स हेतु फेल-क्लोज्ड `ctx.approval` अनिवार्य) |
| `defaultLimit` | `number` | `200` | `sql_query` में `LIMIT` न होने पर स्वतः जोड़ी जाने वाली अधिकतम पंक्तियाँ |

## विकास और लाइसेंस

```bash
# टाइपचेक, यूनिट टेस्ट, G1-G8 स्टैटिक गेट और 11-भाषा README सिंक चलाएँ
pnpm run check
```

- **रनटाइम**: Node `^24.22.3 || >=26.13.1`, DSH `>=0.3.0-rc.4 <0.4.0-0 || >=0.4.0-alpha.1 <0.5.0-0`
- **लाइसेंस**: [Apache-2.0](LICENSE)

<!-- automd:footer -->
© PerryLink · Apache-2.0 · `dsh-sqlbox`
<!-- /automd:footer -->
