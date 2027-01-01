; Instalator „Nagrywanie ekranu by Paker” (Screen Recorder by Paker) – NSIS 3, kodowanie UTF-8 z BOM
; Plik generowany: tools/gen-nsi.py z tools/recorder.nsi.in
Unicode true
ManifestDPIAware true
!define APPNAME "Screen Recorder by Paker"
!define EXE "Screen Recorder by Paker.exe"
!ifndef VERSION
  !define VERSION "1.1.22"
!endif
!ifndef SRCDIR
  !define SRCDIR "..\dist\win-unpacked"
!endif
!define UNINSTKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\PakerRecorder"

OutFile "Recorder-Setup-${VERSION}.exe"
InstallDir "$PROGRAMFILES64\Screen Recorder by Paker"
InstallDirRegKey HKLM "${UNINSTKEY}" "InstallLocation"
RequestExecutionLevel admin
SetCompressor /SOLID lzma
SetCompressorDictSize 64
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "${APPNAME}"
VIAddVersionKey "FileDescription" "Instalator ${APPNAME}"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "Copyright © 2026 PakerSoft (pakersoft.com) – licencja GPL v3"
VIAddVersionKey "CompanyName" "Paker"

!include "MUI2.nsh"
!include "x64.nsh"
!include "FileFunc.nsh"
!include "LogicLib.nsh"
!include "nsDialogs.nsh"
!include "skroty.nsh"
!include "wznowienie.nsh"

!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_WELCOMEFINISHPAGE_BITMAP "welcome.bmp"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "welcome.bmp"
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_RIGHT
!define MUI_HEADERIMAGE_BITMAP "header.bmp"
!define MUI_ABORTWARNING
!define MUI_LANGDLL_REGISTRY_ROOT "HKLM"
!define MUI_LANGDLL_REGISTRY_KEY "Software\Paker\Recorder"
!define MUI_LANGDLL_REGISTRY_VALUENAME "InstallerLanguage"

!define MUI_WELCOMEPAGE_TITLE "$(T_WELCOME)"
!define MUI_WELCOMEPAGE_TEXT "$(T_WELCOME_TEXT)"
!define MUI_PAGE_CUSTOMFUNCTION_SHOW WelcomeAnimShow
!define MUI_PAGE_CUSTOMFUNCTION_LEAVE WelcomeAnimLeave
!insertmacro MUI_PAGE_WELCOME
Page custom LangPageShow LangPageLeave

; ───── animowany ekran powitalny (4 klatki, kolejność tam i z powrotem) ─────
Var AnimIdx
Var AnimImg
Function WelcomeAnimShow
  InitPluginsDir
  File "/oname=$PLUGINSDIR\wa1.bmp" "welcome-1.bmp"
  File "/oname=$PLUGINSDIR\wa2.bmp" "welcome-2.bmp"
  File "/oname=$PLUGINSDIR\wa3.bmp" "welcome-3.bmp"
  File "/oname=$PLUGINSDIR\wa4.bmp" "welcome-4.bmp"
  StrCpy $AnimIdx 0
  StrCpy $AnimImg ""
  ${NSD_CreateTimer} WelcomeAnimTick 250
FunctionEnd
Function WelcomeAnimTick
  Push $0
  IntOp $AnimIdx $AnimIdx + 1
  ${If} $AnimIdx >= 6
    StrCpy $AnimIdx 0
  ${EndIf}
  ${If} $AnimIdx > 3
    IntOp $0 7 - $AnimIdx
  ${Else}
    IntOp $0 $AnimIdx + 1
  ${EndIf}
  ${If} $AnimImg != ""
    ${NSD_FreeImage} $AnimImg
  ${EndIf}
  ${NSD_SetStretchedImage} $mui.WelcomePage.Image "$PLUGINSDIR\wa$0.bmp" $AnimImg
  Pop $0
FunctionEnd
Function WelcomeAnimLeave
  ${NSD_KillTimer} WelcomeAnimTick
FunctionEnd

!insertmacro MUI_PAGE_LICENSE "license.txt"
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES

!define MUI_FINISHPAGE_TITLE "$(T_FINISH)"
!define MUI_FINISHPAGE_TEXT "$(T_FINISH_TEXT)"
!define MUI_FINISHPAGE_RUN ""
!define MUI_FINISHPAGE_RUN_TEXT "$(T_RUN)"
!define MUI_FINISHPAGE_RUN_FUNCTION RunAsUser
!define MUI_PAGE_CUSTOMFUNCTION_SHOW FinishImgShow
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

!define LP_FULL
!insertmacro MUI_LANGUAGE "English"
!insertmacro MUI_LANGUAGE "Polish"
!insertmacro MUI_LANGUAGE "German"
!insertmacro MUI_LANGUAGE "French"
!insertmacro MUI_LANGUAGE "Spanish"
!insertmacro MUI_LANGUAGE "Italian"
!insertmacro MUI_LANGUAGE "PortugueseBR"
!insertmacro MUI_LANGUAGE "Dutch"
!insertmacro MUI_LANGUAGE "Czech"
!insertmacro MUI_LANGUAGE "Slovak"
!insertmacro MUI_LANGUAGE "Ukrainian"
!insertmacro MUI_LANGUAGE "Russian"
!insertmacro MUI_LANGUAGE "Turkish"
!insertmacro MUI_LANGUAGE "SimpChinese"
!include "langpage.nsh"
!insertmacro MUI_RESERVEFILE_LANGDLL

Name "$(APPTITLE)"
BrandingText "$(APPTITLE) ${VERSION}"
LangString T_WELCOME_TEXT ${LANG_ENGLISH} "Free screen recorder from the Paker family – no account, no watermark, no time limit.$\r$\n$\r$\nRecord the whole screen, a window or an area with system sound, microphone and webcam, draw on the screen and save MP4, WebM or GIF. Recordings stay on your computer.$\r$\n$\r$\nClick Next to continue."
LangString T_WELCOME_TEXT ${LANG_POLISH} "Darmowe nagrywanie ekranu z rodziny programów Paker – bez konta, bez znaku wodnego i bez limitu czasu.$\r$\n$\r$\nNagrywaj cały ekran, okno albo obszar z dźwiękiem systemu, mikrofonem i kamerką, rysuj po ekranie i zapisuj MP4, WebM albo GIF. Nagrania zostają na Twoim komputerze.$\r$\n$\r$\nKliknij Dalej, aby kontynuować."
LangString T_WELCOME_TEXT ${LANG_GERMAN} "Kostenloser Bildschirmrekorder aus der Paker-Familie – ohne Konto, ohne Wasserzeichen, ohne Zeitlimit.$\r$\n$\r$\nNimm den ganzen Bildschirm, ein Fenster oder einen Bereich mit Systemton, Mikrofon und Webcam auf, zeichne auf dem Bildschirm und speichere MP4, WebM oder GIF. Aufnahmen bleiben auf Ihrem Computer.$\r$\n$\r$\nKlicken Sie auf Weiter."
LangString T_WELCOME_TEXT ${LANG_FRENCH} "Enregistreur d’écran gratuit de la famille Paker – sans compte, sans filigrane, sans limite de durée.$\r$\n$\r$\nEnregistrez tout l’écran, une fenêtre ou une zone avec le son du système, le micro et la webcam, dessinez sur l’écran et enregistrez en MP4, WebM ou GIF. Les enregistrements restent sur votre ordinateur.$\r$\n$\r$\nCliquez sur Suivant pour continuer."
LangString T_WELCOME_TEXT ${LANG_SPANISH} "Grabador de pantalla gratuito de la familia Paker, sin cuenta, sin marca de agua y sin límite de tiempo.$\r$\n$\r$\nGraba toda la pantalla, una ventana o un área con sonido del sistema, micrófono y cámara, dibuja en la pantalla y guarda en MP4, WebM o GIF. Las grabaciones se quedan en tu ordenador.$\r$\n$\r$\nHaz clic en Siguiente para continuar."
LangString T_WELCOME_TEXT ${LANG_ITALIAN} "Registratore dello schermo gratuito della famiglia Paker, senza account, senza filigrana e senza limiti di tempo.$\r$\n$\r$\nRegistra lo schermo intero, una finestra o un’area con audio di sistema, microfono e webcam, disegna sullo schermo e salva in MP4, WebM o GIF. Le registrazioni restano sul tuo computer.$\r$\n$\r$\nFai clic su Avanti per continuare."
LangString T_WELCOME_TEXT ${LANG_PORTUGUESEBR} "Gravador de ecrã gratuito da família Paker – sem conta, sem marca de água e sem limite de tempo.$\r$\n$\r$\nGrave o ecrã inteiro, uma janela ou uma área com som do sistema, microfone e câmara, desenhe no ecrã e guarde em MP4, WebM ou GIF. As gravações ficam no seu computador.$\r$\n$\r$\nClique em Seguinte para continuar."
LangString T_WELCOME_TEXT ${LANG_DUTCH} "Gratis schermrecorder uit de Paker-familie – zonder account, zonder watermerk, zonder tijdslimiet.$\r$\n$\r$\nNeem het hele scherm, een venster of een gebied op met systeemgeluid, microfoon en webcam, teken op het scherm en sla op als MP4, WebM of GIF. Opnamen blijven op uw computer.$\r$\n$\r$\nKlik op Volgende om door te gaan."
LangString T_WELCOME_TEXT ${LANG_CZECH} "Bezplatné nahrávání obrazovky z rodiny Paker – bez účtu, bez vodoznaku a bez časového limitu.$\r$\n$\r$\nNahrávejte celou obrazovku, okno nebo oblast se zvukem systému, mikrofonem a kamerou, kreslete na obrazovku a ukládejte MP4, WebM nebo GIF. Nahrávky zůstávají ve vašem počítači.$\r$\n$\r$\nPokračujte kliknutím na Další."
LangString T_WELCOME_TEXT ${LANG_SLOVAK} "Bezplatné nahrávanie obrazovky z rodiny Paker – bez účtu, bez vodoznaku a bez časového limitu.$\r$\n$\r$\nNahrávajte celú obrazovku, okno alebo oblasť so zvukom systému, mikrofónom a kamerou, kreslite na obrazovku a ukladajte MP4, WebM alebo GIF. Nahrávky zostávajú vo vašom počítači.$\r$\n$\r$\nPokračujte kliknutím na Ďalej."
LangString T_WELCOME_TEXT ${LANG_UKRAINIAN} "Безкоштовний запис екрана від родини Paker – без облікового запису, без водяного знака й без обмеження часу.$\r$\n$\r$\nЗаписуйте весь екран, вікно або область із системним звуком, мікрофоном і вебкамерою, малюйте на екрані та зберігайте в MP4, WebM або GIF. Записи залишаються на комп’ютері.$\r$\n$\r$\nНатисніть «Далі», щоб продовжити."
LangString T_WELCOME_TEXT ${LANG_RUSSIAN} "Бесплатная запись экрана от семейства Paker – без учётной записи, без водяного знака и без ограничения времени.$\r$\n$\r$\nЗаписывайте весь экран, окно или область с системным звуком, микрофоном и веб-камерой, рисуйте на экране и сохраняйте в MP4, WebM или GIF. Записи остаются на компьютере.$\r$\n$\r$\nНажмите «Далее», чтобы продолжить."
LangString T_WELCOME_TEXT ${LANG_TURKISH} "Paker ailesinden ücretsiz ekran kaydedici – hesap, filigran ve süre sınırı yok.$\r$\n$\r$\nTüm ekranı, bir pencereyi veya bir alanı sistem sesi, mikrofon ve kamerayla kaydedin, ekrana çizin ve MP4, WebM veya GIF olarak kaydedin. Kayıtlar bilgisayarınızda kalır.$\r$\n$\r$\nDevam etmek için İleri’ye tıklayın."
LangString T_WELCOME_TEXT ${LANG_SIMPCHINESE} "来自 Paker 系列的免费屏幕录制程序：无需账户、无水印、无时长限制。$\r$\n$\r$\n录制整个屏幕、窗口或区域，包含系统声音、麦克风和摄像头，可在屏幕上绘图，保存为 MP4、WebM 或 GIF。录制文件保存在您的电脑上。$\r$\n$\r$\n单击“下一步”继续。"
LangString T_FINISH ${LANG_ENGLISH} "Done"
LangString T_FINISH ${LANG_POLISH} "Gotowe"
LangString T_FINISH ${LANG_GERMAN} "Fertig"
LangString T_FINISH ${LANG_FRENCH} "Terminé"
LangString T_FINISH ${LANG_SPANISH} "Listo"
LangString T_FINISH ${LANG_ITALIAN} "Fatto"
LangString T_FINISH ${LANG_PORTUGUESEBR} "Pronto"
LangString T_FINISH ${LANG_DUTCH} "Klaar"
LangString T_FINISH ${LANG_CZECH} "Hotovo"
LangString T_FINISH ${LANG_SLOVAK} "Hotovo"
LangString T_FINISH ${LANG_UKRAINIAN} "Готово"
LangString T_FINISH ${LANG_RUSSIAN} "Готово"
LangString T_FINISH ${LANG_TURKISH} "Tamam"
LangString T_FINISH ${LANG_SIMPCHINESE} "完成"
LangString T_FINISH_TEXT ${LANG_ENGLISH} "Screen Recorder by Paker is installed.$\r$\n$\r$\nStart the program and click Record."
LangString T_FINISH_TEXT ${LANG_POLISH} "Nagrywanie ekranu by Paker jest zainstalowane.$\r$\n$\r$\nUruchom program i kliknij Nagrywaj."
LangString T_FINISH_TEXT ${LANG_GERMAN} "Bildschirmrekorder by Paker ist installiert.$\r$\n$\r$\nStarten Sie das Programm und klicken Sie auf Aufnehmen."
LangString T_FINISH_TEXT ${LANG_FRENCH} "Enregistreur d'écran by Paker est installé.$\r$\n$\r$\nLancez le programme et cliquez sur Enregistrer."
LangString T_FINISH_TEXT ${LANG_SPANISH} "Grabador de pantalla by Paker está instalado.$\r$\n$\r$\nInicia el programa y haz clic en Grabar."
LangString T_FINISH_TEXT ${LANG_ITALIAN} "Registratore dello schermo by Paker è installato.$\r$\n$\r$\nAvvia il programma e fai clic su Registra."
LangString T_FINISH_TEXT ${LANG_PORTUGUESEBR} "Gravador de Ecrã by Paker está instalado.$\r$\n$\r$\nInicie o programa e clique em Gravar."
LangString T_FINISH_TEXT ${LANG_DUTCH} "Schermrecorder by Paker is geïnstalleerd.$\r$\n$\r$\nStart het programma en klik op Opnemen."
LangString T_FINISH_TEXT ${LANG_CZECH} "Nahrávání obrazovky by Paker je nainstalováno.$\r$\n$\r$\nSpusťte program a klikněte na Nahrávat."
LangString T_FINISH_TEXT ${LANG_SLOVAK} "Nahrávanie obrazovky by Paker je nainštalované.$\r$\n$\r$\nSpustite program a kliknite na Nahrávať."
LangString T_FINISH_TEXT ${LANG_UKRAINIAN} "Запис екрана by Paker встановлено.$\r$\n$\r$\nЗапустіть програму й натисніть «Записати»."
LangString T_FINISH_TEXT ${LANG_RUSSIAN} "Запись экрана by Paker установлена.$\r$\n$\r$\nЗапустите программу и нажмите «Записать»."
LangString T_FINISH_TEXT ${LANG_TURKISH} "Ekran Kaydedici by Paker yüklendi.$\r$\n$\r$\nProgramı başlatın ve Kaydet’e tıklayın."
LangString T_FINISH_TEXT ${LANG_SIMPCHINESE} "屏幕录制 by Paker 已安装。$\r$\n$\r$\n启动程序并点击“录制”。"
LangString T_RUN ${LANG_ENGLISH} "Run Screen Recorder by Paker"
LangString T_RUN ${LANG_POLISH} "Uruchom Nagrywanie ekranu by Paker"
LangString T_RUN ${LANG_GERMAN} "Starten: Bildschirmrekorder by Paker"
LangString T_RUN ${LANG_FRENCH} "Lancer Enregistreur d'écran by Paker"
LangString T_RUN ${LANG_SPANISH} "Ejecutar Grabador de pantalla by Paker"
LangString T_RUN ${LANG_ITALIAN} "Avvia Registratore dello schermo by Paker"
LangString T_RUN ${LANG_PORTUGUESEBR} "Executar Gravador de Ecrã by Paker"
LangString T_RUN ${LANG_DUTCH} "Start Schermrecorder by Paker"
LangString T_RUN ${LANG_CZECH} "Spustit Nahrávání obrazovky by Paker"
LangString T_RUN ${LANG_SLOVAK} "Spustiť Nahrávanie obrazovky by Paker"
LangString T_RUN ${LANG_UKRAINIAN} "Запустити Запис екрана by Paker"
LangString T_RUN ${LANG_RUSSIAN} "Запустить Запись экрана by Paker"
LangString T_RUN ${LANG_TURKISH} "Çalıştır: Ekran Kaydedici by Paker"
LangString T_RUN ${LANG_SIMPCHINESE} "运行 屏幕录制 by Paker"
LangString M_X64 ${LANG_ENGLISH} "This program requires 64-bit Windows 10 or 11."
LangString M_X64 ${LANG_POLISH} "Ten program wymaga 64-bitowego Windows 10 lub 11."
LangString M_X64 ${LANG_GERMAN} "Dieses Programm benötigt Windows 10 oder 11 (64 Bit)."
LangString M_X64 ${LANG_FRENCH} "Ce programme nécessite Windows 10 ou 11 en 64 bits."
LangString M_X64 ${LANG_SPANISH} "Este programa requiere Windows 10 u 11 de 64 bits."
LangString M_X64 ${LANG_ITALIAN} "Questo programma richiede Windows 10 o 11 a 64 bit."
LangString M_X64 ${LANG_PORTUGUESEBR} "Este programa requer Windows 10 ou 11 de 64 bits."
LangString M_X64 ${LANG_DUTCH} "Dit programma vereist 64-bits Windows 10 of 11."
LangString M_X64 ${LANG_CZECH} "Tento program vyžaduje 64bitový Windows 10 nebo 11."
LangString M_X64 ${LANG_SLOVAK} "Tento program vyžaduje 64-bitový Windows 10 alebo 11."
LangString M_X64 ${LANG_UKRAINIAN} "Для програми потрібна 64-бітна Windows 10 або 11."
LangString M_X64 ${LANG_RUSSIAN} "Для программы нужна 64-разрядная Windows 10 или 11."
LangString M_X64 ${LANG_TURKISH} "Bu program 64 bit Windows 10 veya 11 gerektirir."
LangString M_X64 ${LANG_SIMPCHINESE} "本程序需要 64 位 Windows 10 或 11。"
LangString M_SHORTCUT ${LANG_ENGLISH} "Screen recorder"
LangString M_SHORTCUT ${LANG_POLISH} "Nagrywanie ekranu"
LangString M_SHORTCUT ${LANG_GERMAN} "Bildschirmaufnahme"
LangString M_SHORTCUT ${LANG_FRENCH} "Enregistrement d’écran"
LangString M_SHORTCUT ${LANG_SPANISH} "Grabación de pantalla"
LangString M_SHORTCUT ${LANG_ITALIAN} "Registrazione dello schermo"
LangString M_SHORTCUT ${LANG_PORTUGUESEBR} "Gravação de ecrã"
LangString M_SHORTCUT ${LANG_DUTCH} "Schermopname"
LangString M_SHORTCUT ${LANG_CZECH} "Nahrávání obrazovky"
LangString M_SHORTCUT ${LANG_SLOVAK} "Nahrávanie obrazovky"
LangString M_SHORTCUT ${LANG_UKRAINIAN} "Запис екрана"
LangString M_SHORTCUT ${LANG_RUSSIAN} "Запись экрана"
LangString M_SHORTCUT ${LANG_TURKISH} "Ekran kaydı"
LangString M_SHORTCUT ${LANG_SIMPCHINESE} "屏幕录制"
LangString APPTITLE ${LANG_ENGLISH} "Screen Recorder by Paker"
LangString T_WELCOME ${LANG_ENGLISH} "Screen Recorder by Paker"
LangString APPTITLE ${LANG_POLISH} "Nagrywanie ekranu by Paker"
LangString T_WELCOME ${LANG_POLISH} "Nagrywanie ekranu by Paker"
LangString APPTITLE ${LANG_GERMAN} "Bildschirmrekorder by Paker"
LangString T_WELCOME ${LANG_GERMAN} "Bildschirmrekorder by Paker"
LangString APPTITLE ${LANG_FRENCH} "Enregistreur d'écran by Paker"
LangString T_WELCOME ${LANG_FRENCH} "Enregistreur d'écran by Paker"
LangString APPTITLE ${LANG_SPANISH} "Grabador de pantalla by Paker"
LangString T_WELCOME ${LANG_SPANISH} "Grabador de pantalla by Paker"
LangString APPTITLE ${LANG_ITALIAN} "Registratore dello schermo by Paker"
LangString T_WELCOME ${LANG_ITALIAN} "Registratore dello schermo by Paker"
LangString APPTITLE ${LANG_PORTUGUESEBR} "Gravador de Ecrã by Paker"
LangString T_WELCOME ${LANG_PORTUGUESEBR} "Gravador de Ecrã by Paker"
LangString APPTITLE ${LANG_DUTCH} "Schermrecorder by Paker"
LangString T_WELCOME ${LANG_DUTCH} "Schermrecorder by Paker"
LangString APPTITLE ${LANG_CZECH} "Nahrávání obrazovky by Paker"
LangString T_WELCOME ${LANG_CZECH} "Nahrávání obrazovky by Paker"
LangString APPTITLE ${LANG_SLOVAK} "Nahrávanie obrazovky by Paker"
LangString T_WELCOME ${LANG_SLOVAK} "Nahrávanie obrazovky by Paker"
LangString APPTITLE ${LANG_UKRAINIAN} "Запис екрана by Paker"
LangString T_WELCOME ${LANG_UKRAINIAN} "Запис екрана by Paker"
LangString APPTITLE ${LANG_RUSSIAN} "Запись экрана by Paker"
LangString T_WELCOME ${LANG_RUSSIAN} "Запись экрана by Paker"
LangString APPTITLE ${LANG_TURKISH} "Ekran Kaydedici by Paker"
LangString T_WELCOME ${LANG_TURKISH} "Ekran Kaydedici by Paker"
LangString APPTITLE ${LANG_SIMPCHINESE} "屏幕录制 by Paker"
LangString T_WELCOME ${LANG_SIMPCHINESE} "屏幕录制 by Paker"

; Uruchomienie programu na koncie użytkownika (bez uprawnień administratora) – przez Eksploratora.
Function RunAsUser
  Exec '"$WINDIR\explorer.exe" "$INSTDIR\${EXE}"'
FunctionEnd

Var FinImg
Function FinishImgShow
  InitPluginsDir
  File "/oname=$PLUGINSDIR\fin.bmp" "welcome.bmp"
  ${NSD_SetStretchedImage} $mui.FinishPage.Image "$PLUGINSDIR\fin.bmp" $FinImg
FunctionEnd

Section "Program" SecMain
  SectionIn RO
  SetShellVarContext all
  !insertmacro PakerZapiszPrace "Screen Recorder by Paker"
  nsExec::Exec 'taskkill /im "${EXE}" /f'
  Sleep 400
  ${GetFileName} "$INSTDIR" $0
  ${If} $0 != "Screen Recorder by Paker"
    StrCpy $INSTDIR "$INSTDIR\Screen Recorder by Paker"
  ${EndIf}
  SetOutPath "$INSTDIR"
  File /r /x "*.pdb" "${SRCDIR}\*.*"
  File "license.txt"
  WriteUninstaller "$INSTDIR\Odinstaluj.exe"

  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\App Paths\${EXE}" "" "$INSTDIR\${EXE}"
  Delete "$SMPROGRAMS\Screen Recorder by Paker.lnk"
  Delete "$SMPROGRAMS\Nagrywanie ekranu by Paker.lnk"
  Delete "$SMPROGRAMS\Bildschirmrekorder by Paker.lnk"
  Delete "$SMPROGRAMS\Enregistreur d'écran by Paker.lnk"
  Delete "$SMPROGRAMS\Grabador de pantalla by Paker.lnk"
  Delete "$SMPROGRAMS\Registratore dello schermo by Paker.lnk"
  Delete "$SMPROGRAMS\Gravador de Ecrã by Paker.lnk"
  Delete "$SMPROGRAMS\Schermrecorder by Paker.lnk"
  Delete "$SMPROGRAMS\Nahrávání obrazovky by Paker.lnk"
  Delete "$SMPROGRAMS\Nahrávanie obrazovky by Paker.lnk"
  Delete "$SMPROGRAMS\Запис екрана by Paker.lnk"
  Delete "$SMPROGRAMS\Запись экрана by Paker.lnk"
  Delete "$SMPROGRAMS\Ekran Kaydedici by Paker.lnk"
  Delete "$SMPROGRAMS\屏幕录制 by Paker.lnk"
  CreateShortCut "$SMPROGRAMS\$(APPTITLE).lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\${EXE}" 0 SW_SHOWNORMAL "" "$(M_SHORTCUT)"


  WriteRegStr HKLM "${UNINSTKEY}" "DisplayName" "$(APPTITLE)"
  WriteRegStr HKLM "${UNINSTKEY}" "DisplayIcon" "$INSTDIR\${EXE},0"
  WriteRegStr HKLM "${UNINSTKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKLM "${UNINSTKEY}" "Publisher" "pakersoft.com"
  WriteRegStr HKLM "${UNINSTKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKLM "${UNINSTKEY}" "UninstallString" '"$INSTDIR\Odinstaluj.exe"'
  WriteRegStr HKLM "${UNINSTKEY}" "QuietUninstallString" '"$INSTDIR\Odinstaluj.exe" /S'
  WriteRegDWORD HKLM "${UNINSTKEY}" "NoModify" 1
  WriteRegDWORD HKLM "${UNINSTKEY}" "NoRepair" 1
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  WriteRegDWORD HKLM "${UNINSTKEY}" "EstimatedSize" "$0"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
SectionEnd

Function .onInstSuccess
  ${GetParameters} $R0
  ClearErrors
  ${GetOptions} $R0 "/RUN" $R1
  ${IfNot} ${Errors}
    Exec '"$WINDIR\explorer.exe" "$INSTDIR\${EXE}"'
  ${EndIf}
FunctionEnd

Function .onInit
  Call LangParse
  ${IfNot} ${RunningX64}
    MessageBox MB_ICONSTOP "$(M_X64)"
    Abort
  ${EndIf}
  SetRegView 64
FunctionEnd

Function un.onInit
  !insertmacro MUI_UNGETLANGUAGE
  SetRegView 64
FunctionEnd

Section "Uninstall"
  SetShellVarContext all
  nsExec::Exec 'taskkill /im "${EXE}" /f'
  Sleep 300
  DeleteRegKey HKLM "Software\Microsoft\Windows\CurrentVersion\App Paths\${EXE}"
  DeleteRegKey HKLM "Software\Paker\Recorder"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "io.github.jkusa87art.recorder"
  !insertmacro PakerUsunSkroty "$INSTDIR\${EXE}" all
  Delete "$SMPROGRAMS\Screen Recorder by Paker.lnk"
  Delete "$SMPROGRAMS\Nagrywanie ekranu by Paker.lnk"
  Delete "$SMPROGRAMS\Bildschirmrekorder by Paker.lnk"
  Delete "$SMPROGRAMS\Enregistreur d'écran by Paker.lnk"
  Delete "$SMPROGRAMS\Grabador de pantalla by Paker.lnk"
  Delete "$SMPROGRAMS\Registratore dello schermo by Paker.lnk"
  Delete "$SMPROGRAMS\Gravador de Ecrã by Paker.lnk"
  Delete "$SMPROGRAMS\Schermrecorder by Paker.lnk"
  Delete "$SMPROGRAMS\Nahrávání obrazovky by Paker.lnk"
  Delete "$SMPROGRAMS\Nahrávanie obrazovky by Paker.lnk"
  Delete "$SMPROGRAMS\Запис екрана by Paker.lnk"
  Delete "$SMPROGRAMS\Запись экрана by Paker.lnk"
  Delete "$SMPROGRAMS\Ekran Kaydedici by Paker.lnk"
  Delete "$SMPROGRAMS\屏幕录制 by Paker.lnk"
  ${un.GetFileName} "$INSTDIR" $0
  ${If} $0 == "Screen Recorder by Paker"
    RMDir /r "$INSTDIR"
  ${Else}
    Delete "$INSTDIR\${EXE}"
    Delete "$INSTDIR\Odinstaluj.exe"
    RMDir "$INSTDIR"
  ${EndIf}
  DeleteRegKey HKLM "${UNINSTKEY}"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
SectionEnd
