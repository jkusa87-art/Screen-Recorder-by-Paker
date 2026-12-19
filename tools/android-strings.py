#!/usr/bin/env python3
"""Tworzy android/app/src/main/res/values*/strings.xml (14 języków)."""
import json, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NAMES = json.load(open(os.path.join(ROOT, 'i18n', 'names.json'), encoding='utf-8'))
L = ['en','pl','de','fr','es','it','pt','nl','cs','sk','uk','ru','tr','zh']
S = {
 'no_app': ['No app can open this','Brak aplikacji, która to otworzy','Keine App kann das öffnen','Aucune application ne peut ouvrir ceci','Ninguna aplicación puede abrir esto','Nessuna app può aprirlo','Nenhuma app pode abrir isto','Geen app kan dit openen','Žádná aplikace to neotevře','Žiadna aplikácia to neotvorí','Немає програми, що це відкриє','Нет приложения, которое это откроет','Bunu açabilecek uygulama yok','没有可打开此内容的应用'],
 'n_channel': ['Screen recording','Nagrywanie ekranu','Bildschirmaufnahme','Enregistrement d’écran','Grabación de pantalla','Registrazione dello schermo','Gravação de ecrã','Schermopname','Nahrávání obrazovky','Nahrávanie obrazovky','Запис екрана','Запись экрана','Ekran kaydı','屏幕录制'],
 'n_starting': ['Getting ready…','Przygotowanie…','Vorbereitung…','Préparation…','Preparando…','Preparazione…','A preparar…','Voorbereiden…','Příprava…','Príprava…','Підготовка…','Подготовка…','Hazırlanıyor…','正在准备…'],
 'n_count': ['Starting in %d…','Start za %d…','Start in %d…','Début dans %d…','Empieza en %d…','Inizio tra %d…','Começa em %d…','Start over %d…','Start za %d…','Štart o %d…','Старт через %d…','Старт через %d…','%d sn sonra başlıyor…','%d 秒后开始…'],
 'n_rec': ['Recording','Nagrywanie','Aufnahme','Enregistrement','Grabando','Registrazione','A gravar','Opnemen','Nahrávání','Nahrávanie','Запис','Запись','Kaydediliyor','正在录制'],
 'n_paused': ['Paused','Wstrzymano','Pausiert','En pause','En pausa','In pausa','Em pausa','Gepauzeerd','Pozastaveno','Pozastavené','Призупинено','Приостановлено','Duraklatıldı','已暂停'],
 'n_saving': ['Saving the recording…','Zapisywanie nagrania…','Aufnahme wird gespeichert…','Enregistrement du fichier…','Guardando la grabación…','Salvataggio della registrazione…','A guardar a gravação…','Opname opslaan…','Ukládání nahrávky…','Ukladanie nahrávky…','Збереження запису…','Сохранение записи…','Kayıt kaydediliyor…','正在保存录制…'],
 'n_pause': ['Pause','Pauza','Pause','Pause','Pausa','Pausa','Pausa','Pauze','Pauza','Pauza','Пауза','Пауза','Duraklat','暂停'],
 'n_resume': ['Resume','Wznów','Fortsetzen','Reprendre','Reanudar','Riprendi','Retomar','Hervatten','Pokračovat','Pokračovať','Продовжити','Продолжить','Devam et','继续'],
 'n_stop': ['Stop','Zatrzymaj','Stopp','Arrêter','Detener','Ferma','Parar','Stoppen','Zastavit','Zastaviť','Зупинити','Остановить','Durdur','停止'],
}
def esc(s): return s.replace('&','&amp;').replace('<','&lt;').replace("'", "\\'").replace('"','\\"')
for i, l in enumerate(L):
    d = os.path.join(ROOT, 'android/app/src/main/res', 'values' if l == 'en' else 'values-' + l)
    os.makedirs(d, exist_ok=True)
    rows = [f'    <string name="app_name">{esc(NAMES[l])}</string>'] + [f'    <string name="{k}"' + (' formatted="true"' if '%' in v[i] else '') + f'>{esc(v[i])}</string>' for k, v in S.items()]
    open(os.path.join(d, 'strings.xml'), 'w', encoding='utf-8').write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n' + '\n'.join(rows) + '\n</resources>\n')
print('ok')
