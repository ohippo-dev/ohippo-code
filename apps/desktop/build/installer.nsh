!ifmacrodef installKimiProtocol
  !macro customInstall
    !insertmacro installKimiProtocol
  !macroend
!endif

!macro customUnInstall
  ${IfNot} ${isUpdated}
    StrCpy $R8 1
    ClearErrors
    ExecWait '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" --restore-lid-sleep-on-uninstall' $R8
    ${If} ${Errors}
      StrCpy $R8 1
    ${EndIf}
    ${If} $R8 != 0
      DetailPrint "Lid-close power settings restore returned $R8"
      ${If} $R8 == 2
        StrCpy $R9 "${PRODUCT_NAME} is still running in the background, so lid-close power settings could not be restored.$\r$\n$\r$\nClose ${PRODUCT_NAME} completely and retry, or continue uninstalling and check Windows Power Options > Lid close action afterwards.$\r$\n$\r$\nContinue uninstalling?"
      ${Else}
        StrCpy $R9 "Could not restore lid-close power settings automatically (administrator approval may have been declined, or the saved power plan backup is unavailable).$\r$\n$\r$\nYou can continue uninstalling and restore it manually in Control Panel > Power Options > Change plan settings > Change advanced power settings > Power buttons and lid > Lid close action.$\r$\n$\r$\nContinue uninstalling?"
      ${EndIf}
      StrCpy $R7 0
      MessageBox MB_YESNO|MB_ICONEXCLAMATION|MB_DEFBUTTON1 "$R9" /SD IDYES IDYES +2
      StrCpy $R7 1
      ${If} $R7 == 1
        SetErrorLevel 1
        Abort
      ${EndIf}
    ${EndIf}
  ${EndIf}
  !ifmacrodef uninstallKimiProtocol
    !insertmacro uninstallKimiProtocol
  !endif
!macroend
