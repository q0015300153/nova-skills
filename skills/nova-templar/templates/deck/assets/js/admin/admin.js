/* admin.html: the author's editor. It is the SAME site as index.html (same top bar, rail, chapters, sections, styles), with editing added on the page:
 *   - every title, lead, "Remember" note and key point has an edit button; the narration of a section can be edited line by line
 *     (add, edit, delete, reorder) and every line shows its id and its voice;
 *   - one extra rail page, "Author tools": the site folder, drop zone and upload report, subtitle download / upload, voice upload, hand-over;
 *   - the top bar shows an "Editor" mark, the save state and the save button.
 * FILES CAN BE DROPPED ANYWHERE on the page: subtitles (.vtt .srt .csv), the voice files made from them (.mp3 .m4a .ogg .wav .webm .aac),
 * a .zip of them, or whole folders. Files of several languages can be dropped together: the language comes from the file or folder name
 * (ja.vtt, s04-c1.ja.mp3, ja/s04-c1.mp3), otherwise the language selected in the top bar. A voice file belongs to the line whose id is in its name
 * (s04-c1); a file dropped on one line belongs to that line whatever it is called.
 * Voice is not recorded here: the author makes it with their own tools from the downloaded subtitles and drops the files back in.
 * Not edited here: pictures, video, hands-on widgets, layout and structure (built with AI help from deck/slides.json).
 *
 * SAVING WRITES INTO THE SITE FOLDER, so index.html (same folder) shows the change on its next load: assets/js/content/overrides.js
 * (PF.OVERRIDES), assets/js/content/audio.js and assets/audio/<lang>/<cueId>.<ext>. A page may only write to a folder the author picked
 * (File System Access API: Chrome, Edge), so the author connects the folder once; the browser keeps the choice and every later change is
 * saved by itself. Where that API is missing (Firefox, Safari) the same files are downloaded as one zip to unpack over the site folder.
 * To hand the site to readers, delete admin.html.
 * Layers, from bottom to top: built text (locales) < author changes (overrides.js) < a reader's own edits (their browser; not shown here).
 * The editor's own text follows the site language (English, Traditional Chinese, Korean, Japanese, German; English for others; ?ui=ko forces one).
 *
 * The reader code (deck/deck.js, core/platform.js) calls the hooks of PF.admin only when this file is loaded, which is only admin.html.
 * PF.admin = { paragraph, afterFill, section, chapter, plan, save, saveZip, useFolder, drop, fromFiles, state, ... } (also used by tests). */
(function () {
  'use strict';
  const PF = window.PF;
  const { h, icon, md } = PF.util;

  // ------------------------------------------------------------------ the editor's own text
  const UI = {
    en: {
      mode: 'Editor', tools: 'Author tools', toolsIntro: 'This is the same site as index.html, with editing added. Change text and narration right on the page; drop subtitle and voice files anywhere. Changes are saved into the site folder, so index.html shows them the next time it is opened or reloaded.',
      unsaved: '{n} unsaved change(s)', allSaved: 'No changes', exported: 'Update downloaded: unzip it over the site folder',
      saving: 'Saving…', savedOk: 'Saved in the site folder', notLinked: 'Site folder not connected',
      folder: 'Site folder', connect: 'Connect the site folder', allow: 'Allow saving', change: 'Choose another folder', saveNow: 'Save',
      folderNone: 'Choose the folder this admin.html is in (index.html is there too). The browser asks once for permission to edit it; after that every change is saved by itself. Or open admin.html through author.cmd: no choosing at all.', folderSrv: 'Author mode: this page is served from the site folder, so every change is saved into it by itself. Reload index.html to see it.',
      folderAsk: 'The browser needs your permission again to save into "{name}".', folderOk: 'Connected to "{name}". Every change is saved by itself; reload index.html to see it.',
      folderNo: 'This browser cannot save into a folder. Open admin.html in Chrome or Edge, or download the update and unzip it over the site folder.',
      wrongFolder: 'That is not the folder of this site. Choose the folder this admin.html is in (index.html is there too).',
      savedToast: 'Saved {n} file(s) into the site folder.', saveFail: 'Could not save: {e}', upToDate: 'Everything is already saved.',
      zipHint: 'For a browser that cannot save into a folder, or to send your changes to someone: unzip it over the site folder (keep the folders, overwrite).',
      scopeNoVoice: 'Only lines without voice', fmtScript: 'Script', bulkFolder: 'Choose a folder', clipsAt: 'Saved clips are the files in assets/audio/<language>/.',
      deliver: 'Hand over to readers', deliverHelp: 'Delete admin.html and the author.* files, then share the folder. Readers open index.html.',
      save: 'Download update (.zip)', zipped: 'Downloaded {n} file(s). Unzip them over the site folder (keep the folders and overwrite), then open index.html.', nothing: 'Nothing to save.',
      revert: 'Restore built text', revertAsk: 'Discard your changes to this section in this language?',
      edit: 'Edit', ok: 'Apply', cancel: 'Cancel', addLead: 'Add a lead', addNote: 'Add a "Remember" note',
      fKicker: 'Kicker', fTitle: 'Title', fLead: 'Lead', fNote: '"Remember" note', pointHead: 'Heading', pointText: 'Text', pointTag: 'Label', pointCell: 'Cell', layouts: 'Layout gallery',
      hintFormat: 'Formatting: **bold**, `code`, [label](https://…).',
      addLine: 'Add a line', up: 'Move up', down: 'Move down', del: 'Delete',
      noVoice: 'No voice', siteVoice: 'Voice: {ext}', newVoice: 'New voice (not saved)', play: 'Play', upload: 'Choose an audio file', removeVoice: 'Remove voice', dropRow: 'Drop an audio file here',
      subs: 'Subtitles', subDownload: 'Download subtitles', scopeAll: 'All languages', subUpload: 'Choose subtitle files',
      subHint: 'Lines are matched by their id (the cue identifier in VTT / SRT, the first column of CSV). A language code in the file name (ja.vtt, s04.de.srt) picks the language; otherwise the language selected in the top bar is used.',
      voice: 'Voice', bulkVoice: 'Choose audio files or a zip', bulkHint: 'File names contain the line id, for example s04-c1.mp3. For several languages put the language in the name or folder: s04-c1.ja.mp3 or ja/s04-c1.mp3.',
      dropTitle: 'Drop files here', dropHint: 'Subtitles (.vtt .srt .csv), voice (.mp3 .m4a .ogg .wav .webm), a .zip or whole folders. Several languages at once is fine.', dropOver: 'Drop to add the files',
      report: 'Last upload', repSubs: '{f} ({l}): {n} line(s) updated, {u} not recognised', repVoice: '{f} → {l} · {id}', repSkip: '{f}: not recognised', repMore: '… and {n} more', subReport: 'Updated {n} line(s); {u} not recognised.', bulkReport: 'Added {n} clip(s); {u} not recognised.',
      aiNote: 'Pictures, video, hands-on exercises and the layout are not edited here: describe the change to the AI assistant and rebuild.',
      leave: 'There are unsaved changes.', ver: 'Changes are stored in assets/js/content/overrides.js. Rebuilding the site keeps them.',
    },
    'zh-Hant': {
      mode: '編輯模式', tools: '作者工具', toolsIntro: '這就是 index.html 的同一個網站，只是多了編輯功能。可直接在頁面上修改文字與旁白，字幕和配音檔可拖放到任何地方。變更會直接存進網站資料夾，重新整理或再次開啟 index.html 就會看到。',
      unsaved: '有 {n} 項未儲存的變更', allSaved: '沒有變更', exported: '已下載更新檔：請解壓縮覆蓋到網站資料夾',
      saving: '儲存中…', savedOk: '已存入網站資料夾', notLinked: '尚未連接網站資料夾',
      folder: '網站資料夾', connect: '連接網站資料夾', allow: '允許儲存', change: '改選其他資料夾', saveNow: '儲存',
      folderNone: '請選擇 admin.html 所在的資料夾（index.html 也在同一個資料夾）。瀏覽器只會詢問一次編輯權限，之後每次變更都會自動儲存。 也可以改用 author.cmd 開啟 admin.html，就完全不用選。', folderSrv: '作者模式：這個頁面就是由網站資料夾提供的，每次變更都會自動存進資料夾，重新整理 index.html 即可看到。',
      folderAsk: '瀏覽器需要你再次允許，才能存入「{name}」。', folderOk: '已連接「{name}」。每次變更都會自動儲存，重新整理 index.html 即可看到。',
      folderNo: '這個瀏覽器無法直接存入資料夾。請改用 Chrome 或 Edge 開啟 admin.html，或下載更新檔後解壓縮覆蓋到網站資料夾。',
      wrongFolder: '這不是這個網站的資料夾。請選擇 admin.html 所在的資料夾（index.html 也在同一個資料夾）。',
      savedToast: '已將 {n} 個檔案存入網站資料夾。', saveFail: '無法儲存：{e}', upToDate: '所有變更都已儲存。',
      zipHint: '適用於無法直接存入資料夾的瀏覽器，或要把變更交給別人時：保留資料夾結構，解壓縮並覆蓋到網站資料夾。',
      scopeNoVoice: '只有沒有配音的行', fmtScript: '講稿', bulkFolder: '選擇資料夾', clipsAt: '已儲存的配音就是 assets/audio/<語言>/ 裡的檔案。',
      deliver: '交付給讀者', deliverHelp: '刪除 admin.html（以及 author.* 檔），再把整個資料夾交給讀者即可。讀者開啟的是 index.html。',
      save: '下載更新檔 (.zip)', zipped: '已下載 {n} 個檔案。請保留資料夾結構，解壓縮並覆蓋到網站資料夾，再開啟 index.html。', nothing: '沒有需要儲存的內容。',
      revert: '還原成建置的文字', revertAsk: '要放棄這個語言中此段落的所有變更嗎？',
      edit: '編輯', ok: '套用', cancel: '取消', addLead: '新增導言', addNote: '新增「記住」提示',
      fKicker: '眉標', fTitle: '標題', fLead: '導言', fNote: '「記住」提示', pointHead: '標題', pointText: '內文', pointTag: '標籤', pointCell: '欄位', layouts: '排版圖庫',
      hintFormat: '格式：**粗體**、`程式碼`、[文字](https://…)。',
      addLine: '新增一行', up: '上移', down: '下移', del: '刪除',
      noVoice: '沒有配音', siteVoice: '配音：{ext}', newVoice: '新配音（尚未儲存）', play: '播放', upload: '選擇音檔', removeVoice: '移除配音', dropRow: '把音檔拖放到這裡',
      subs: '字幕', subDownload: '下載字幕', scopeAll: '所有語言', subUpload: '選擇字幕檔',
      subHint: '依行的 id 比對（VTT / SRT 的 cue 識別碼，或 CSV 的第一欄）。檔名含語言代碼（ja.vtt、s04.de.srt）就會套用到該語言，否則使用上方列選擇的語言。',
      voice: '配音', bulkVoice: '選擇音檔或 zip', bulkHint: '檔名要包含行的 id，例如 s04-c1.mp3。多個語言請把語言放在檔名或資料夾：s04-c1.ja.mp3 或 ja/s04-c1.mp3。',
      dropTitle: '把檔案拖放到這裡', dropHint: '字幕（.vtt .srt .csv）、配音（.mp3 .m4a .ogg .wav .webm）、.zip 或整個資料夾，可以一次放多個語言。', dropOver: '放開即可加入檔案',
      report: '上次上傳', repSubs: '{f}（{l}）：更新 {n} 行，{u} 行無法辨識', repVoice: '{f} → {l} · {id}', repSkip: '{f}：無法辨識', repMore: '… 還有 {n} 項', subReport: '更新了 {n} 行，{u} 行無法辨識。', bulkReport: '加入 {n} 個音檔，{u} 個無法辨識。',
      aiNote: '圖片、影片、互動練習與版面不在這裡編輯：請向 AI 助理描述修改內容後重新建置。',
      leave: '有尚未儲存的變更。', ver: '變更存在 assets/js/content/overrides.js，重新建置網站也會保留。',
    },
    ko: {
      mode: '편집 모드', tools: '작성자 도구', toolsIntro: 'index.html과 같은 사이트에 편집 기능을 더한 화면입니다. 텍스트와 내레이션을 페이지에서 바로 고치고, 자막과 음성 파일은 어디에나 끌어다 놓으세요. 변경 사항은 사이트 폴더에 바로 저장되며, index.html을 새로 고치거나 다시 열면 반영됩니다.',
      unsaved: '저장하지 않은 변경 {n}건', allSaved: '변경 사항 없음', exported: '업데이트를 내려받았습니다: 사이트 폴더에 압축을 풀어 덮어쓰세요',
      saving: '저장 중…', savedOk: '사이트 폴더에 저장됨', notLinked: '사이트 폴더가 연결되지 않음',
      folder: '사이트 폴더', connect: '사이트 폴더 연결', allow: '저장 허용', change: '다른 폴더 선택', saveNow: '저장',
      folderNone: 'admin.html이 있는 폴더(index.html도 같은 폴더에 있습니다)를 선택하세요. 브라우저가 편집 권한을 한 번 묻고, 그 뒤로는 변경할 때마다 자동으로 저장됩니다. author.cmd로 admin.html을 열면 선택할 필요가 없습니다.', folderSrv: '작성자 모드: 이 페이지는 사이트 폴더에서 제공되므로 변경할 때마다 폴더에 자동 저장됩니다. index.html을 새로 고치면 볼 수 있습니다.',
      folderAsk: '"{name}"에 저장하려면 브라우저에서 다시 허용해야 합니다.', folderOk: '"{name}"에 연결되었습니다. 변경할 때마다 자동으로 저장되며, index.html을 새로 고치면 볼 수 있습니다.',
      folderNo: '이 브라우저는 폴더에 직접 저장할 수 없습니다. Chrome 또는 Edge에서 admin.html을 열거나, 업데이트를 내려받아 사이트 폴더에 압축을 풀어 덮어쓰세요.',
      wrongFolder: '이 사이트의 폴더가 아닙니다. admin.html이 있는 폴더(index.html도 같은 폴더에 있습니다)를 선택하세요.',
      savedToast: '파일 {n}개를 사이트 폴더에 저장했습니다.', saveFail: '저장하지 못했습니다: {e}', upToDate: '모든 변경 사항이 이미 저장되어 있습니다.',
      zipHint: '폴더에 직접 저장할 수 없는 브라우저를 쓰거나 변경 사항을 다른 사람에게 보낼 때: 폴더 구조를 유지한 채 사이트 폴더에 압축을 풀어 덮어쓰세요.',
      scopeNoVoice: '음성이 없는 줄만', fmtScript: '대본', bulkFolder: '폴더 선택', clipsAt: '저장된 음성은 assets/audio/<언어>/ 폴더의 파일입니다.',
      deliver: '독자에게 전달', deliverHelp: 'admin.html(과 author.* 파일)을 삭제한 뒤 폴더를 전달하세요. 독자는 index.html을 엽니다.',
      save: '업데이트 받기 (.zip)', zipped: '파일 {n}개를 내려받았습니다. 폴더 구조를 유지한 채 사이트 폴더에 압축을 풀어 덮어쓴 다음 index.html을 여세요.', nothing: '저장할 내용이 없습니다.',
      revert: '빌드된 텍스트로 되돌리기', revertAsk: '이 언어에서 이 섹션의 변경 사항을 모두 버릴까요?',
      edit: '편집', ok: '적용', cancel: '취소', addLead: '도입문 추가', addNote: '"기억하기" 메모 추가',
      fKicker: '상단 문구', fTitle: '제목', fLead: '도입문', fNote: '"기억하기" 메모', pointHead: '제목', pointText: '내용', pointTag: '라벨', pointCell: '셀', layouts: '레이아웃 갤러리',
      hintFormat: '서식: **굵게**, `코드`, [라벨](https://…).',
      addLine: '줄 추가', up: '위로', down: '아래로', del: '삭제',
      noVoice: '음성 없음', siteVoice: '음성: {ext}', newVoice: '새 음성 (저장 전)', play: '재생', upload: '오디오 파일 선택', removeVoice: '음성 삭제', dropRow: '오디오 파일을 여기에 놓으세요',
      subs: '자막', subDownload: '자막 내려받기', scopeAll: '모든 언어', subUpload: '자막 파일 선택',
      subHint: '줄 id로 매칭합니다 (VTT / SRT의 큐 식별자, CSV의 첫 열). 파일 이름에 언어 코드(ja.vtt, s04.de.srt)가 있으면 그 언어에 적용되고, 없으면 상단에서 선택한 언어를 씁니다.',
      voice: '음성', bulkVoice: '오디오 파일 또는 zip 선택', bulkHint: '파일 이름에 줄 id를 넣으세요. 예: s04-c1.mp3. 여러 언어는 이름이나 폴더에 언어를 넣습니다: s04-c1.ja.mp3 또는 ja/s04-c1.mp3.',
      dropTitle: '파일을 여기에 놓으세요', dropHint: '자막(.vtt .srt .csv), 음성(.mp3 .m4a .ogg .wav .webm), .zip 또는 폴더 전체. 여러 언어를 한꺼번에 놓아도 됩니다.', dropOver: '놓으면 파일이 추가됩니다',
      report: '마지막 업로드', repSubs: '{f} ({l}): {n}줄 업데이트, {u}줄 인식 못함', repVoice: '{f} → {l} · {id}', repSkip: '{f}: 인식 못함', repMore: '… 외 {n}건', subReport: '{n}줄을 업데이트했고 {u}줄은 인식하지 못했습니다.', bulkReport: '오디오 {n}개를 추가했고 {u}개는 인식하지 못했습니다.',
      aiNote: '그림, 영상, 실습, 레이아웃은 여기서 편집하지 않습니다. AI 어시스턴트에게 변경 내용을 설명하고 다시 빌드하세요.',
      leave: '저장하지 않은 변경 사항이 있습니다.', ver: '변경 사항은 assets/js/content/overrides.js에 저장되며, 사이트를 다시 빌드해도 유지됩니다.',
    },
    ja: {
      mode: '編集モード', tools: '作成者ツール', toolsIntro: 'index.html と同じサイトに編集機能を加えた画面です。文章とナレーションはページ上で直接直せます。字幕と音声ファイルはどこにでもドロップできます。変更はサイトのフォルダーに直接保存され、index.html を再読み込みするか開き直すと反映されます。',
      unsaved: '未保存の変更が {n} 件あります', allSaved: '変更はありません', exported: '更新をダウンロードしました。サイトのフォルダーに解凍して上書きしてください',
      saving: '保存中…', savedOk: 'サイトのフォルダーに保存済み', notLinked: 'サイトのフォルダーが未接続です',
      folder: 'サイトのフォルダー', connect: 'サイトのフォルダーに接続', allow: '保存を許可', change: '別のフォルダーを選ぶ', saveNow: '保存',
      folderNone: 'admin.html があるフォルダー(index.html も同じ場所にあります)を選んでください。ブラウザーが編集の許可を一度だけ確認し、その後は変更のたびに自動で保存されます。 author.cmd から admin.html を開けば、選ぶ必要はありません。', folderSrv: '作成者モード: このページはサイトのフォルダーから提供されるため、変更のたびに自動で保存されます。index.html を再読み込みすると確認できます。',
      folderAsk: '「{name}」に保存するには、ブラウザーでもう一度許可が必要です。', folderOk: '「{name}」に接続しました。変更のたびに自動で保存され、index.html を再読み込みすると確認できます。',
      folderNo: 'このブラウザーはフォルダーに直接保存できません。Chrome または Edge で admin.html を開くか、更新をダウンロードしてサイトのフォルダーに解凍して上書きしてください。',
      wrongFolder: 'このサイトのフォルダーではありません。admin.html があるフォルダー(index.html も同じ場所にあります)を選んでください。',
      savedToast: '{n} 個のファイルをサイトのフォルダーに保存しました。', saveFail: '保存できませんでした: {e}', upToDate: 'すべての変更は保存済みです。',
      zipHint: 'フォルダーに直接保存できないブラウザーを使う場合や、変更をほかの人に渡す場合: フォルダー構成を保ったままサイトのフォルダーに解凍して上書きします。',
      scopeNoVoice: '音声のない行だけ', fmtScript: '台本', bulkFolder: 'フォルダーを選択', clipsAt: '保存済みの音声は assets/audio/<言語>/ にあるファイルです。',
      deliver: '読者に渡す', deliverHelp: 'admin.html(と author.* ファイル)を削除してから、フォルダーごと渡してください。読者が開くのは index.html です。',
      save: '更新をダウンロード (.zip)', zipped: '{n} 個のファイルをダウンロードしました。フォルダー構成を保ったままサイトのフォルダーに解凍して上書きし、index.html を開いてください。', nothing: '保存する内容がありません。',
      revert: 'ビルド時の文章に戻す', revertAsk: 'この言語でのこのセクションの変更をすべて破棄しますか？',
      edit: '編集', ok: '適用', cancel: 'キャンセル', addLead: 'リード文を追加', addNote: '「覚えておこう」を追加',
      fKicker: '見出し上の文', fTitle: 'タイトル', fLead: 'リード文', fNote: '「覚えておこう」メモ', pointHead: '見出し', pointText: '本文', pointTag: 'ラベル', pointCell: 'セル', layouts: 'レイアウト一覧',
      hintFormat: '書式: **太字**、`コード`、[ラベル](https://…)。',
      addLine: '行を追加', up: '上へ', down: '下へ', del: '削除',
      noVoice: '音声なし', siteVoice: '音声: {ext}', newVoice: '新しい音声（未保存）', play: '再生', upload: '音声ファイルを選択', removeVoice: '音声を削除', dropRow: 'ここに音声ファイルをドロップ',
      subs: '字幕', subDownload: '字幕をダウンロード', scopeAll: 'すべての言語', subUpload: '字幕ファイルを選択',
      subHint: '行の id で照合します（VTT / SRT のキュー識別子、CSV の 1 列目）。ファイル名に言語コード（ja.vtt、s04.de.srt）があればその言語に、なければ上部で選んだ言語に適用されます。',
      voice: '音声', bulkVoice: '音声ファイルまたは zip を選択', bulkHint: 'ファイル名に行の id を入れてください。例: s04-c1.mp3。複数の言語はファイル名かフォルダーに言語を入れます: s04-c1.ja.mp3 または ja/s04-c1.mp3。',
      dropTitle: 'ここにファイルをドロップ', dropHint: '字幕（.vtt .srt .csv）、音声（.mp3 .m4a .ogg .wav .webm）、.zip、フォルダーごとでも構いません。複数の言語をまとめてドロップできます。', dropOver: 'ドロップしてファイルを追加',
      report: '前回のアップロード', repSubs: '{f}（{l}）: {n} 行を更新、{u} 行は認識できません', repVoice: '{f} → {l} · {id}', repSkip: '{f}: 認識できません', repMore: '… ほか {n} 件', subReport: '{n} 行を更新しました。{u} 行は認識できませんでした。', bulkReport: '音声を {n} 個追加しました。{u} 個は認識できませんでした。',
      aiNote: '画像、動画、ハンズオン、レイアウトはここでは編集しません。AI アシスタントに変更内容を伝えて再ビルドしてください。',
      leave: '未保存の変更があります。', ver: '変更は assets/js/content/overrides.js に保存され、サイトを再ビルドしても残ります。',
    },
    de: {
      mode: 'Editor-Modus', tools: 'Autoren-Werkzeuge', toolsIntro: 'Das ist dieselbe Seite wie index.html, mit zusätzlichen Bearbeitungsfunktionen. Texte und Sprechtext lassen sich direkt auf der Seite ändern; Untertitel- und Audiodateien können überall abgelegt werden. Änderungen werden direkt im Seitenordner gespeichert und erscheinen in index.html, sobald die Seite neu geladen oder geöffnet wird.',
      unsaved: '{n} ungespeicherte Änderung(en)', allSaved: 'Keine Änderungen', exported: 'Update heruntergeladen: über den Seitenordner entpacken',
      saving: 'Wird gespeichert…', savedOk: 'Im Seitenordner gespeichert', notLinked: 'Seitenordner nicht verbunden',
      folder: 'Seitenordner', connect: 'Seitenordner verbinden', allow: 'Speichern erlauben', change: 'Anderen Ordner wählen', saveNow: 'Speichern',
      folderNone: 'Wähle den Ordner, in dem diese admin.html liegt (index.html liegt auch dort). Der Browser fragt einmal nach der Erlaubnis zum Bearbeiten; danach wird jede Änderung von selbst gespeichert. Oder öffne admin.html über author.cmd: dann musst du nichts wählen.', folderSrv: 'Autorenmodus: Diese Seite kommt aus dem Seitenordner, jede Änderung wird dort von selbst gespeichert. Lade index.html neu, um sie zu sehen.',
      folderAsk: 'Der Browser braucht erneut deine Erlaubnis, um in „{name}“ zu speichern.', folderOk: 'Verbunden mit „{name}“. Jede Änderung wird von selbst gespeichert; lade index.html neu, um sie zu sehen.',
      folderNo: 'Dieser Browser kann nicht in einen Ordner speichern. Öffne admin.html in Chrome oder Edge, oder lade das Update herunter und entpacke es über den Seitenordner.',
      wrongFolder: 'Das ist nicht der Ordner dieser Seite. Wähle den Ordner, in dem diese admin.html liegt (index.html liegt auch dort).',
      savedToast: '{n} Datei(en) im Seitenordner gespeichert.', saveFail: 'Speichern fehlgeschlagen: {e}', upToDate: 'Alle Änderungen sind bereits gespeichert.',
      zipHint: 'Für einen Browser, der nicht in einen Ordner speichern kann, oder um die Änderungen weiterzugeben: mit Ordnerstruktur über den Seitenordner entpacken (überschreiben).',
      scopeNoVoice: 'Nur Zeilen ohne Audio', fmtScript: 'Skript', bulkFolder: 'Ordner wählen', clipsAt: 'Gespeicherte Audiodateien liegen in assets/audio/<Sprache>/.',
      deliver: 'An Lesende übergeben', deliverHelp: 'Lösche admin.html (und die author.*-Dateien) und gib dann den Ordner weiter. Geöffnet wird index.html.',
      save: 'Update herunterladen (.zip)', zipped: '{n} Datei(en) heruntergeladen. Mit Ordnerstruktur über den Seitenordner entpacken (überschreiben), dann index.html öffnen.', nothing: 'Es gibt nichts zu speichern.',
      revert: 'Gebauten Text wiederherstellen', revertAsk: 'Alle Änderungen an diesem Abschnitt in dieser Sprache verwerfen?',
      edit: 'Bearbeiten', ok: 'Übernehmen', cancel: 'Abbrechen', addLead: 'Einleitung hinzufügen', addNote: 'Merksatz hinzufügen',
      fKicker: 'Überzeile', fTitle: 'Titel', fLead: 'Einleitung', fNote: 'Merksatz', pointHead: 'Überschrift', pointText: 'Text', pointTag: 'Etikett', pointCell: 'Zelle', layouts: 'Layout-Galerie',
      hintFormat: 'Formatierung: **fett**, `Code`, [Text](https://…).',
      addLine: 'Zeile hinzufügen', up: 'Nach oben', down: 'Nach unten', del: 'Löschen',
      noVoice: 'Keine Audiodatei', siteVoice: 'Audio: {ext}', newVoice: 'Neues Audio (nicht gespeichert)', play: 'Abspielen', upload: 'Audiodatei wählen', removeVoice: 'Audio entfernen', dropRow: 'Audiodatei hier ablegen',
      subs: 'Untertitel', subDownload: 'Untertitel herunterladen', scopeAll: 'Alle Sprachen', subUpload: 'Untertiteldateien wählen',
      subHint: 'Zeilen werden über ihre ID zugeordnet (Cue-Kennung in VTT / SRT, erste Spalte in CSV). Ein Sprachcode im Dateinamen (ja.vtt, s04.de.srt) bestimmt die Sprache, sonst gilt die oben gewählte.',
      voice: 'Sprache', bulkVoice: 'Audiodateien oder ZIP wählen', bulkHint: 'Der Dateiname enthält die Zeilen-ID, z. B. s04-c1.mp3. Bei mehreren Sprachen die Sprache in Namen oder Ordner schreiben: s04-c1.ja.mp3 oder ja/s04-c1.mp3.',
      dropTitle: 'Dateien hier ablegen', dropHint: 'Untertitel (.vtt .srt .csv), Audio (.mp3 .m4a .ogg .wav .webm), eine .zip oder ganze Ordner. Mehrere Sprachen auf einmal sind möglich.', dropOver: 'Loslassen, um die Dateien hinzuzufügen',
      report: 'Letzter Upload', repSubs: '{f} ({l}): {n} Zeile(n) aktualisiert, {u} nicht erkannt', repVoice: '{f} → {l} · {id}', repSkip: '{f}: nicht erkannt', repMore: '… und {n} weitere', subReport: '{n} Zeile(n) aktualisiert, {u} nicht erkannt.', bulkReport: '{n} Audiodatei(en) hinzugefügt, {u} nicht erkannt.',
      aiNote: 'Bilder, Videos, praktische Übungen und das Layout werden hier nicht bearbeitet: Beschreibe die Änderung dem KI-Assistenten und baue neu.',
      leave: 'Es gibt ungespeicherte Änderungen.', ver: 'Änderungen liegen in assets/js/content/overrides.js. Ein Neubau der Seite behält sie.',
    },
  };
  const forced = new URLSearchParams(location.search).get('ui');
  const A = (k, v) => { const u = UI[forced] ? forced : UI[PF.i18n.lang] ? PF.i18n.lang : 'en'; let s = (UI[u] && UI[u][k]) || UI.en[k] || k; if (v) s = s.replace(/\{(\w+)\}/g, (m, x) => (v[x] != null ? v[x] : m)); return s; };

  // ------------------------------------------------------------------ state
  const OV = (PF.OVERRIDES = PF.OVERRIDES && typeof PF.OVERRIDES === 'object' ? PF.OVERRIDES : {});
  OV.text = OV.text || {}; OV.cues = OV.cues || {};
  const AUD = (PF.AUDIO = PF.AUDIO || {});
  const pending = {};            // 'lang/id' -> { blob, ext, url }   voice added in this session
  const removed = new Set();     // 'lang/id'                          site voice to delete on save
  const dirty = new Set();       // what changed, for the counter
  const secs = new Map();        // section id -> { sec, fill }        sections on the page, to refresh after an upload
  let langOv = null, rev = 0, exportedRev = -1, report = [], reportEl = null, folderEl = null;
  let SRV = false;                 // opened through author.cmd: the page is served from the site folder and saves into it, no picking
  let FS = typeof window.showDirectoryPicker === 'function';   // can this browser write into a folder the author picks?
  let dir = null, kept = null, busy = false, again = false, saveT = 0;   // dir: connected folder · kept: a folder the browser remembers but must be allowed again
  const curLang = () => langOv || PF.i18n.lang;
  const state = { get lang() { return curLang(); }, get dirty() { return [...dirty]; }, get report() { return report; }, get folder() { return dir ? dir.name : null; }, get canWrite() { return FS; }, pending, removed };

  const D = () => PF.DECK || [];
  const byId = (id) => D().find((s) => s.id === id);
  const kk = (l, id) => l + '/' + id;
  const J = (v) => JSON.stringify(v);
  const baseOf = (id, key) => { const k = 'deck.' + id + '.' + key, v = PF.i18n.base(k, curLang()); return v !== undefined ? v : PF.i18n.base(k, 'en'); };
  const nowOf = (id, key) => PF.i18n.get('deck.' + id + '.' + key, curLang());
  /** Run fn with another content language selected (its locale is loaded first), then go back. Used when a dropped file is for another language. */
  async function inLang(l, fn) {
    if (l === curLang()) return fn();
    const old = langOv; await PF.i18n.load(l); langOv = l;
    try { return await fn(); } finally { langOv = old; }
  }
  function badge() {
    const sent = dirty.size && exportedRev === rev;
    const txt = busy ? A('saving') : dirty.size ? (sent ? A('exported') : A('unsaved', { n: dirty.size })) : dir ? A('savedOk') : FS ? A('notLinked') : A('allSaved');
    document.querySelectorAll('.ad-badge').forEach((b) => { b.textContent = txt; b.classList.toggle('dirty', !busy && ((!!dirty.size && !sent) || (FS && !dir))); });
  }
  /** Every change goes through here. With the site folder connected it is written a moment later, so index.html follows. */
  const mark = (k) => { dirty.add(k); rev++; badge(); if (dir) { clearTimeout(saveT); saveT = setTimeout(() => saveFolder(), 500); } };

  // ------------------------------------------------------------------ text overrides
  function setText(id, key, val) {
    const l = curLang(), full = 'deck.' + id + '.' + key, t = (OV.text[l] = OV.text[l] || {});
    if (J(val) === J(baseOf(id, key))) delete t[full]; else t[full] = val;
    if (!Object.keys(t).length) delete OV.text[l];
    mark('text:' + l + ':' + full);
  }
  /** The built cue list of a section (no author changes): ids c1.., then folded-in extras. */
  function builtCues(slide) {
    const c = baseOf(slide.id, 'cues') || [], e = baseOf(slide.id, 'extra') || [];
    return [...c.map((t, i) => ({ id: slide.id + '-c' + (i + 1), t })), ...e.map((x) => ({ id: x.id, t: x.t }))];
  }
  const cueOv = (slide) => OV.cues[curLang()] && OV.cues[curLang()][slide.id];
  /** Start editing the narration of a section: copy its current list into the overrides. */
  function cueList(slide) {
    const l = curLang();
    if (!cueOv(slide)) { (OV.cues[l] = OV.cues[l] || {})[slide.id] = builtCues(slide); }
    return OV.cues[l][slide.id];
  }
  function cuesTouched(slide) {
    const l = curLang(), list = cueOv(slide); if (!list) return;
    if (J(list) === J(builtCues(slide))) { delete OV.cues[l][slide.id]; if (!Object.keys(OV.cues[l]).length) delete OV.cues[l]; }
    mark('cues:' + l + ':' + slide.id);
  }
  const cueView = (slide) => cueOv(slide) || builtCues(slide);      // read-only view; the overrides list is only created by an edit
  const nextId = (slide) => {
    let n = 0; Object.keys(OV.cues).forEach((l) => ((OV.cues[l] || {})[slide.id] || []).forEach((c) => { const m = /-a(\d+)$/.exec(c.id); if (m) n = Math.max(n, +m[1]); }));
    return slide.id + '-a' + (n + 1);
  };
  const modified = (slide) => Object.keys(OV.text[curLang()] || {}).some((k) => k.startsWith('deck.' + slide.id + '.')) || !!(OV.cues[curLang()] && OV.cues[curLang()][slide.id]);

  // ------------------------------------------------------------------ voice (the site's clip registry is told about the new and removed clips)
  const A0 = { has: PF.audio.has, url: PF.audio.url, any: PF.audio.any };
  PF.audio.has = (id, l) => { l = l || PF.i18n.lang; const k = kk(l, id); return pending[k] ? true : removed.has(k) ? false : A0.has(id, l); };
  PF.audio.url = (id, l) => { l = l || PF.i18n.lang; const k = kk(l, id); return pending[k] ? pending[k].url : removed.has(k) ? null : A0.url(id, l); };
  PF.audio.any = (l) => { l = l || PF.i18n.lang; return Object.keys(pending).some((k) => k.startsWith(l + '/')) || A0.any(l); };
  function setClip(l, id, blob, ext) {
    const k = kk(l, id); if (pending[k]) URL.revokeObjectURL(pending[k].url);
    pending[k] = { blob, ext, url: URL.createObjectURL(blob) }; removed.delete(k); mark('audio:' + k);
  }
  /** What the voice mark of a line says. A clip already written into the folder counts as the site's own. */
  const vText = (l, id) => { const p = pending[kk(l, id)]; return p && !p.saved ? A('newVoice') : PF.audio.has(id, l) ? A('siteVoice', { ext: (p && p.ext) || (AUD[l] || {})[id] || '' }) : A('noVoice'); };
  const voiceLabels = () => document.querySelectorAll('.ad-vstat[data-k]').forEach((e) => { const [l, ...r] = e.dataset.k.split('/'); e.textContent = vText(l, r.join('/')); });
  function removeClip(l, id) {
    const k = kk(l, id); if (pending[k]) { URL.revokeObjectURL(pending[k].url); delete pending[k]; }
    if (AUD[l] && AUD[l][id]) removed.add(k);
    mark('audio:' + k);
  }
  let player = null;
  function play(l, id) { const u = PF.audio.url(id, l); if (!u) return; if (player) player.pause(); player = new Audio(u); player.play().catch(() => {}); }
  const AUDIO_EXT = /\.(mp3|m4a|ogg|oga|opus|wav|webm|aac|flac)$/i, SUB_EXT = /\.(vtt|srt|csv)$/i;
  const normExt = (e) => { e = String(e).toLowerCase(); return e === 'oga' ? 'ogg' : e === 'mpeg' ? 'mp3' : e; };
  const MIME = { mp3: 'audio/mpeg', m4a: 'audio/mp4', ogg: 'audio/ogg', oga: 'audio/ogg', opus: 'audio/ogg', wav: 'audio/wav', webm: 'audio/webm', aac: 'audio/aac', flac: 'audio/flac' };

  // ------------------------------------------------------------------ save: the generated files, into the site folder or as one zip
  const HEAD_OV = '/* Written by admin.html. The author\'s changes to the built text and narration; index.html reads it at start-up.\n * Safe to keep in version control. Rebuilding the site (deck-build) does not touch it. */\n';
  const HEAD_AUD = '/* Voice clips the site ships with: { <lang>: { <cueId>: \'<extension>\' } }. Written by admin.html / deck-build.mjs / export-narration.mjs\n * from the files in assets/audio/<lang>/. A page opened from disk cannot list a folder, so the list is kept here. */\n';
  function plan() {
    const files = [], removes = [], clips = [], gone = [...removed];
    const clean = { v: 1, updated: new Date().toISOString().slice(0, 10), text: {}, cues: {} };
    Object.keys(OV.text).forEach((l) => { if (Object.keys(OV.text[l]).length) clean.text[l] = OV.text[l]; });
    Object.keys(OV.cues).forEach((l) => { if (Object.keys(OV.cues[l]).length) clean.cues[l] = OV.cues[l]; });
    files.push({ path: 'assets/js/content/overrides.js', data: HEAD_OV + 'window.PF = window.PF || {};\nPF.OVERRIDES = ' + JSON.stringify(clean, null, 1) + ';\n' });
    const map = JSON.parse(JSON.stringify(AUD));
    gone.forEach((k) => { const [l, ...r] = k.split('/'), id = r.join('/'); if (map[l] && map[l][id]) { removes.push('assets/audio/' + l + '/' + id + '.' + map[l][id]); delete map[l][id]; } });
    Object.entries(pending).forEach(([k, p]) => {
      const [l, ...r] = k.split('/'), id = r.join('/'); map[l] = map[l] || {};
      if (p.saved) { map[l][id] = p.ext; return; }                 // already a file in the site folder
      if (map[l][id] && map[l][id] !== p.ext) removes.push('assets/audio/' + l + '/' + id + '.' + map[l][id]);
      map[l][id] = p.ext; files.push({ path: 'assets/audio/' + l + '/' + id + '.' + p.ext, data: p.blob }); clips.push(p);
    });
    Object.keys(map).forEach((l) => { if (!Object.keys(map[l]).length) delete map[l]; });
    files.push({ path: 'assets/js/content/audio.js', data: HEAD_AUD + 'window.PF = window.PF || {};\nPF.AUDIO = ' + JSON.stringify(map, null, 1) + ';\n' });
    return { files, removes, audio: map, clips, gone };
  }
  async function saveZip() {
    if (!dirty.size) { PF.io.toast(A('nothing')); return 0; }
    const p = plan(), enc = new TextEncoder(), items = [];
    for (const f of p.files) items.push({ name: f.path, data: f.data instanceof Blob ? new Uint8Array(await f.data.arrayBuffer()) : enc.encode(f.data) });
    items.push({ name: 'README-update.txt', data: enc.encode('Unzip this over the site folder, keep the folders (assets/js/content, assets/audio) and overwrite.\nThen open index.html.\n' + (p.removes.length ? 'You can delete these old clips:\n' + p.removes.join('\n') + '\n' : '')) });
    PF.io.download('site-update-' + new Date().toISOString().slice(0, 10) + '.zip', PF.io.zip(items), 'application/zip');
    exportedRev = rev; badge(); PF.io.toast(A('zipped', { n: p.files.length }));
    return p.files.length;
  }

  // The site folder. The browser hands out a folder only when the author picks it; the handle is kept in IndexedDB so the next visit needs
  // one click at most (none where the browser remembers the permission).
  const KEY = 'dir:' + location.pathname;
  const kv = (mode, fn) => new Promise((res) => {
    try {
      const rq = indexedDB.open('pf-admin:' + PF.SITE.id, 1);
      rq.onupgradeneeded = () => rq.result.createObjectStore('kv');
      rq.onerror = rq.onblocked = () => res(null);
      rq.onsuccess = () => { const db = rq.result; try { const t = db.transaction('kv', mode), r = fn(t.objectStore('kv')); t.oncomplete = () => { db.close(); res(r ? r.result : null); }; t.onerror = t.onabort = () => { db.close(); res(null); }; } catch (e) { db.close(); res(null); } };
    } catch (e) { res(null); }
  });
  const sub = async (d, path, create) => { for (const part of path.split('/').filter(Boolean)) d = await d.getDirectoryHandle(part, { create: !!create }); return d; };
  const cut = (path) => { const i = path.lastIndexOf('/'); return [path.slice(0, i), path.slice(i + 1)]; };
  const put = async (path, data) => { if (SRV) { const r = await fetch('/__save/' + path, { method: 'PUT', body: data }); if (!r.ok) throw new Error(await r.text()); return; } const [d, name] = cut(path), w = await (await (await sub(dir, d, true)).getFileHandle(name, { create: true })).createWritable(); await w.write(data); await w.close(); };
  const del = async (path) => { if (SRV) { await fetch('/__save/' + path, { method: 'DELETE' }); return; } const [d, name] = cut(path); try { await (await sub(dir, d)).removeEntry(name); } catch (e) { /* already gone */ } };
  /** Is this the folder of THIS site? It holds index.html and a site.js that carries this site's id. */
  async function isSite(d) {
    try { await d.getFileHandle('index.html'); const f = await (await (await sub(d, 'assets/js/content')).getFileHandle('site.js')).getFile(); return (await f.text()).includes(PF.SITE.id); } catch (e) { return false; }
  }
  function folderChanged() { if (PF.shell) PF.shell.refresh(); fillFolder(); badge(); }
  /** Connect a folder handle (picked by the author, remembered by the browser, or given by a test) and save what is waiting. */
  async function useFolder(d) {
    if (!d || !(await isSite(d))) { if (kept === d) kept = null; folderChanged(); PF.io.toast(A('wrongFolder')); return false; }
    dir = kept = d; await kv('readwrite', (st) => st.put(d, KEY)); folderChanged();
    if (dirty.size) await saveFolder(true); else PF.io.toast(A('folderOk', { name: d.name }));
    return true;
  }
  /** The connect button. Must run inside a click: allow a remembered folder again, or let the author pick one. */
  async function connect(pick) {
    if (!window.showDirectoryPicker || SRV) return false;
    try {
      if (kept && !pick) { if ((await kept.requestPermission({ mode: 'readwrite' })) === 'granted') return await useFolder(kept); kept = null; folderChanged(); return false; }
      return await useFolder(await window.showDirectoryPicker({ id: 'site', mode: 'readwrite' }));
    } catch (e) { if (e.name !== 'AbortError') PF.io.toast(A('saveFail', { e: e.message })); return false; }
  }
  /** Write the changed files into the site folder. One run at a time; a change made meanwhile starts another run. Returns the number of files written. */
  async function saveFolder(manual) {
    if (busy) { again = true; return 0; }
    clearTimeout(saveT); busy = true; badge();
    const at = rev, p = plan(); let ok = false;
    try {
      for (const f of p.files) await put(f.path, f.data);
      for (const r of p.removes) await del(r);
      Object.keys(AUD).forEach((l) => delete AUD[l]); Object.assign(AUD, p.audio);     // the page now matches the folder
      p.clips.forEach((c) => { c.saved = true; }); p.gone.forEach((k) => removed.delete(k));
      if (at === rev) dirty.clear(); else again = true;
      ok = true;
    } catch (e) {
      if (e.name === 'NotAllowedError' || e.name === 'NotFoundError') dir = null;       // permission taken back, or the folder moved: connect again
      PF.io.toast(A('saveFail', { e: e.message }));
    }
    busy = false; voiceLabels(); if (!dir) folderChanged(); else badge();
    if (ok && manual) PF.io.toast(A('savedToast', { n: p.files.length }));
    if (ok && again) { again = false; return p.files.length + (await saveFolder()); }
    again = false;
    return ok ? p.files.length : 0;
  }
  /** The save button: connect the folder when needed, write into it, or download the zip where a page cannot write to a folder. */
  async function save() {
    if (!FS) return saveZip();
    if (!dir) return (await connect()) ? 1 : 0;
    if (!dirty.size) { PF.io.toast(A('upToDate')); return 0; }
    return saveFolder(true);
  }
  if (location.protocol === 'http:') fetch('/__site').then((r) => r.json()).then((j) => { if (j && j.id === PF.SITE.id) { SRV = FS = true; dir = { name: location.host }; kept = null; folderChanged(); } }).catch(() => { /* a plain web server: no author mode */ });
  if (FS) (async () => {          // a folder connected on an earlier visit
    const d = await kv('readonly', (st) => st.get(KEY)); if (SRV || !d || !d.queryPermission) return;
    kept = d;
    try { if ((await d.queryPermission({ mode: 'readwrite' })) === 'granted' && (await isSite(d))) dir = d; } catch (e) { /* ask on the first click */ }
    folderChanged();
  })();

  // ------------------------------------------------------------------ subtitles and voice: dropped, chosen or bulk
  const plain = (s) => PF.io.plain(s);
  const FMT = Object.assign({}, PF.io.FORMATS, { md: { ext: 'md', mime: 'text/markdown;charset=utf-8' } });   // md = a script to read from
  /** Download one subtitle file per narrated line, for every language, as one zip: <lang>/<line id>.<ext>.
   *  The base name is the line id, the same as the voice clip's (assets/audio/<lang>/<line id>.mp3), so the pair matches by name.
   *  slideId limits it to one section; noVoice keeps only the lines that still have no voice clip. */
  async function downloadSubs(fmt, slideId, noVoice) {
    const enc = new TextEncoder(), files = [];
    for (const l of PF.LANGS.map((x) => x.code)) {
      await PF.i18n.load(l);   // other languages load on demand; without this their text falls back to English
      PF.deck.cuesFor(l, true).forEach((c) => {
        if (!c.text || (slideId && c.slide !== slideId) || (noVoice && PF.audio.has(c.id, l))) return;
        files.push({ name: l + '/' + c.id + '.' + FMT[fmt].ext, data: enc.encode(PF.io.subtitles([c], fmt, l)) });
      });
    }
    if (!files.length) { PF.io.toast(A('nothing')); return 0; }
    PF.io.download('subtitles-' + fmt + '-' + new Date().toISOString().slice(0, 10) + '.zip', PF.io.zip(files), 'application/zip');
    PF.io.toast(files.length + ' ✓');
    return files.length;
  }
  /** Which content language a file is for: a language code as a whole word in its path (ja.vtt, ja/s04-c1.mp3, s04-c1.zh-Hant.mp3), else the one selected. */
  const ALIAS = { zh: 'zh', tw: 'zh-Hant', hant: 'zh-Hant', kr: 'ko', jp: 'ja', jpn: 'ja', deu: 'de', ger: 'de' };
  function langOf(path, fallback) {
    const codes = PF.LANGS.map((l) => l.code).sort((a, b) => b.length - a.length), p = String(path).replace(/\.[A-Za-z0-9]+$/, '');
    const has = (c) => new RegExp('(^|[^A-Za-z0-9])' + c.replace(/[-]/g, '[-_]') + '(?![A-Za-z0-9])', 'i').test(p);
    for (const c of codes) if (has(c)) return c;
    for (const a of Object.keys(ALIAS)) if (has(a)) { const t = ALIAS[a], hit = codes.find((c) => c === t) || codes.find((c) => c.toLowerCase().startsWith(t.toLowerCase())); if (hit) return hit; }
    return fallback || curLang();
  }
  /** Update the narration of the file's language from a subtitle text. Returns { n, u }. */
  async function applySubs(text, l) {
    return inLang(l, () => {
      const all = PF.deck.cuesFor(curLang(), true), order = all.map((c) => c.id), bySlide = {}; all.forEach((c) => { bySlide[c.id] = c.slide; });
      let n = 0, u = 0;
      PF.io.parseSubtitles(text, order).forEach((it) => {
        const sid = bySlide[it.id], slide = sid && byId(sid); if (!slide) { u++; return; }
        const list = cueList(slide), c = list.find((x) => x.id === it.id);
        if (c && plain(c.t) !== it.text) { c.t = it.text; n++; }
        cuesTouched(slide);
      });
      return { n, u };
    });
  }
  /** The line id a voice file is for: the longest known id that appears in its name as a whole token. */
  function idIn(name, ids) {
    const base = name.replace(AUDIO_EXT, '');
    let best = null;
    ids.forEach((id) => { const i = base.indexOf(id); if (i < 0) return; const before = base[i - 1], after = base[i + id.length]; if ((before && /[A-Za-z0-9]/.test(before)) || (after && /[A-Za-z0-9]/.test(after))) return; if (!best || id.length > best.length) best = id; });
    return best;
  }
  /** One dropped / chosen file list: [{ file | blob, path }]. Zips are opened. Fills the report and returns counts. */
  async function drop(items, opts) {
    const list = []; let u = 0, nSub = 0, nVoice = 0, subU = 0; report = [];
    for (const it of items) {
      const path = it.path || (it.file && (it.file.webkitRelativePath || it.file.name)) || '';
      if (/\.zip$/i.test(path) && it.file) {
        const zl = langOf(path, null);
        (await PF.io.unzip(await it.file.arrayBuffer())).forEach((z) => { if (!/\/$/.test(z.name)) list.push({ path: (zl && !langOf(z.name, null) ? zl + '/' : '') + z.name, blob: new Blob([z.data], { type: MIME[normExt(z.name.split('.').pop())] || 'application/octet-stream' }) }); });
      } else list.push({ path, blob: it.file || it.blob });
    }
    const idCache = {};
    const idsOf = async (l) => idCache[l] || (idCache[l] = await inLang(l, () => PF.deck.cuesFor(curLang(), true).map((c) => c.id)));
    for (const it of list) {
      const name = it.path.split(/[\\/]/).pop();
      if (SUB_EXT.test(name)) {
        const l = (opts && opts.lang) || langOf(it.path), r = await applySubs(await it.blob.text(), l); nSub += r.n; subU += r.u;
        report.push(A('repSubs', { f: name, l, n: r.n, u: r.u }));
      } else if (AUDIO_EXT.test(name)) {
        const l = (opts && opts.lang) || langOf(it.path), id = (opts && opts.id) || idIn(name, await idsOf(l));
        if (!id) { u++; report.push(A('repSkip', { f: name })); continue; }
        setClip(l, id, it.blob, normExt(name.split('.').pop())); nVoice++; report.push(A('repVoice', { f: name, l, id }));
      } else if (!/^(\.|__MACOSX)/.test(name) && name !== 'README-update.txt') { u++; report.push(A('repSkip', { f: name })); }
    }
    const msg = [nSub || subU ? A('subReport', { n: nSub, u: subU }) : '', nVoice || u ? A('bulkReport', { n: nVoice, u }) : ''].filter(Boolean).join(' ');
    if (msg) PF.io.toast(msg);
    refreshAll();
    return { subs: nSub, voice: nVoice, unknown: u };
  }
  const fromFiles = (files, opts) => drop([...files].map((f) => ({ file: f })), opts);
  /** Files and folders from a drag-and-drop event. The entries must be read inside the event, so they are taken before any await. */
  function dropped(dt) {
    const its = [...(dt.items || [])], entries = its.map((i) => (i.webkitGetAsEntry ? i.webkitGetAsEntry() : null)), plainFiles = [...(dt.files || [])];
    const direct = its.map((i) => (i.kind === 'file' && i.getAsFile ? i.getAsFile() : null)); // taken now: used when an entry cannot be read
    if (!entries.length || entries.some((e) => !e)) return Promise.resolve(plainFiles.map((f) => ({ file: f })));
    const walk = (en, base, fb) => new Promise((res) => {
      if (en.isFile) { en.file((f) => res([{ file: f, path: base + f.name }]), () => res(fb ? [{ file: fb, path: base + fb.name }] : [])); return; }
      const rd = en.createReader(), out = [];
      const more = () => rd.readEntries(async (es) => { if (!es.length) { res(out); return; } for (const e of es) out.push(...(await walk(e, base + en.name + '/'))); more(); }, () => res(out));
      more();
    });
    return Promise.all(entries.map((e, k) => walk(e, '', direct[k]))).then((a) => a.flat());
  }
  /** After an upload: refill every section on the page, the top bar (voice switch) and the report. */
  function refreshAll() {
    secs.forEach((v, id) => { if (v.sec.isConnected) v.fill(); else secs.delete(id); });
    if (PF.shell) PF.shell.refresh();
    fillReport(); badge();
  }

  // ------------------------------------------------------------------ editing on the page
  window.addEventListener('beforeunload', (e) => { if (dirty.size && exportedRev !== rev) { e.preventDefault(); e.returnValue = A('leave'); } });
  const ibtn = (name, label, fn, cls) => h('button', { type: 'button', class: ['tool-btn', cls], title: label, 'aria-label': label, onclick: fn }, icon(name));
  const pen = (fn) => ibtn('edit', A('edit'), (e) => { e.stopPropagation(); fn(); }, 'ad-pen');

  /** Replace `target` with a small form (one input per field); Apply gives { key: value }, Cancel puts the target back. */
  function editFields(target, fields, apply) {
    const els = fields.map((f) => {
      const el = f.multi ? h('textarea', { rows: String(f.multi === true ? 3 : f.multi) }, f.value || '') : h('input', { type: 'text', value: f.value || '' });
      return { f, el };
    });
    const form = h('div', { class: 'ad-form' },
      els.map(({ f, el }) => h('label', { class: 'ad-field' }, h('span', null, f.label), el)),
      h('p', { class: 'ad-hint' }, A('hintFormat')),
      h('div', { class: 'btn-row' }, h('button', { type: 'button', class: 'btn sm primary', onclick: () => { const out = {}; els.forEach(({ f, el }) => { out[f.key] = el.value; }); apply(out); } }, A('ok')), h('button', { type: 'button', class: 'btn sm', onclick: () => form.replaceWith(target) }, A('cancel'))));
    target.replaceWith(form); (els[0] && els[0].el).focus();
  }

  /** One narration line in edit mode: text, id, reorder / edit / delete and its voice. Called by deck.js instead of the reader's paragraph. */
  function paragraph(slide, c, ctx) {
    const l = curLang(), list = cueView(slide), i = list.findIndex((x) => x.id === c.id), k = kk(l, c.id);
    const p = h('p', { class: 'say ad-say', 'data-cue': c.id });
    const move = (d) => { const j = i + d, ls = cueList(slide); if (j < 0 || j >= ls.length) return; [ls[i], ls[j]] = [ls[j], ls[i]]; cuesTouched(slide); ctx.refreshSection(slide); };
    const editLine = () => {
      const area = h('textarea', { rows: '4', 'aria-label': c.id }, cueView(slide)[i] ? cueView(slide)[i].t : c.text);
      const form = h('div', { class: 'note-form' }, area, h('p', { class: 'ad-hint' }, A('hintFormat')), h('div', { class: 'btn-row' },
        h('button', { type: 'button', class: 'btn sm primary', onclick: () => { cueList(slide)[i].t = area.value; cuesTouched(slide); ctx.refreshSection(slide); } }, A('ok')),
        h('button', { type: 'button', class: 'btn sm', onclick: () => ctx.refreshSection(slide) }, A('cancel'))));
      p.replaceWith(form); area.focus();
    };
    const fileIn = h('input', { type: 'file', accept: 'audio/*', hidden: true });
    fileIn.addEventListener('change', () => { const f = fileIn.files[0]; if (f) { setClip(l, c.id, f, normExt(f.name.split('.').pop() || 'mp3')); refreshAll(); } });
    const has = PF.audio.has(c.id, l);
    p.append(h('span', { class: 'say-text', html: md(c.text) }), h('code', { class: 'ad-id' }, c.id),
      h('span', { class: 'say-tools' }, ibtn('edit', A('edit'), editLine), ibtn('chevron', A('up'), () => move(-1), 'rot-up'), ibtn('chevron', A('down'), () => move(1), 'rot-down'),
        ibtn('trash', A('del'), () => { cueList(slide).splice(i, 1); cuesTouched(slide); ctx.refreshSection(slide); })),
      h('span', { class: 'ad-voice', title: A('dropRow') }, icon('volume'), h('span', { class: ['ad-vstat', has ? 'on' : ''], 'data-k': k }, vText(l, c.id)),
        has ? ibtn('play', A('play'), () => play(l, c.id)) : null, ibtn('upload', A('upload'), () => fileIn.click()), fileIn,
        has ? ibtn('x', A('removeVoice'), () => { removeClip(l, c.id); refreshAll(); }) : null));
    // a single audio file dropped on this line belongs to this line, whatever it is called
    const files = (e) => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
    p.addEventListener('dragover', (e) => { if (files(e)) { e.preventDefault(); e.stopPropagation(); p.classList.add('over'); } });
    p.addEventListener('dragleave', () => p.classList.remove('over'));
    p.addEventListener('drop', (e) => { if (!files(e)) return; e.preventDefault(); e.stopPropagation(); p.classList.remove('over'); const f = [...e.dataTransfer.files].find((x) => AUDIO_EXT.test(x.name)); if (f) { setClip(l, c.id, f, normExt(f.name.split('.').pop())); refreshAll(); } });
    return p;
  }

  /** The narration block's header in edit mode: subtitles of this section, add a line. */
  function afterFill(sec, slide, ctx, parts) {
    secs.set(slide.id, { sec, fill: parts.fill });
    sec.classList.toggle('ad-mod', modified(slide));
    const fmt = () => PF.io.format();
    parts.sideHead.replaceChildren(h('b', null, icon('cc'), PF.t('deck.ui.narration')), h('span', { class: 'sec-tools' },
      ibtn('download', A('subDownload'), () => downloadSubs(fmt(), slide.id)),
      ibtn('plus', A('addLine'), () => {
        if (parts.prose.querySelector('.note-form')) return;
        const area = h('textarea', { rows: '3', 'aria-label': A('addLine') });
        const form = h('div', { class: 'note-form' }, area, h('p', { class: 'ad-hint' }, A('hintFormat')), h('div', { class: 'btn-row' },
          h('button', { type: 'button', class: 'btn sm primary', onclick: () => { if (!area.value.trim()) return; cueList(slide).push({ id: nextId(slide), t: area.value.trim() }); cuesTouched(slide); ctx.refreshSection(slide); } }, A('ok')),
          h('button', { type: 'button', class: 'btn sm', onclick: () => form.remove() }, A('cancel'))));
        parts.prose.append(form); area.focus();
      }, 'sec-add')));
    parts.back.replaceChildren();
  }

  /** Edit buttons on a section's written content (title, kicker, lead, note, key points) and "restore built text". */
  function section(sec, slide, ctx) {
    const id = slide.id, done = () => { if (PF.shell) PF.shell.refresh(); ctx.rebuildSection(slide); };
    const field = (key, label, multi) => { const v = nowOf(id, key); return { key, label, multi, value: typeof v === 'string' ? v : '' }; };
    const apply = (vals) => { Object.keys(vals).forEach((k) => { if (vals[k] !== (nowOf(id, k) || '')) setText(id, k, vals[k]); }); done(); };
    const head = sec.querySelector('.sec-title'), kicker = sec.querySelector('.kicker');
    if (head) head.append(pen(() => editFields(head, [slide.layout === 'cover' && kicker ? field('kicker', A('fKicker')) : null, field('title', A('fTitle'))].filter(Boolean), apply)));
    const lead = sec.querySelector('.sec-head .lead');
    if (lead) { lead.append(' '); lead.append(pen(() => editFields(lead, [field('lead', A('fLead'), true)], apply))); }
    else if (head) { const add = h('button', { type: 'button', class: 'btn sm ghost ad-add' }, icon('plus'), A('addLead')); add.addEventListener('click', () => editFields(add, [field('lead', A('fLead'), true)], apply)); head.after(add); }
    const main = sec.querySelector('.sec-main'), note = sec.querySelector('.remember');
    if (note) note.querySelector('b').append(pen(() => editFields(note, [field('note', A('fNote'), true)], apply)));
    else if (main && slide.layout !== 'chapter') { const add = h('button', { type: 'button', class: 'btn sm ghost ad-add' }, icon('plus'), A('addNote')); add.addEventListener('click', () => editFields(add, [field('note', A('fNote'), true)], apply)); main.append(add); }
    const pts = nowOf(id, 'points');
    sec.querySelectorAll('.pts .pt').forEach((el) => {
      const i = +el.dataset.i, p = Array.isArray(pts) && pts[i]; if (!p) return;
      el.classList.add('ad-edit');
      // A point can be a card, a table row, a node of a diagram or a chart row: the pen sits where the layout says ([data-pen]) and the
      // form opens under the whole layout, so no layout is broken by a form in the middle of it. Every word the layout draws is editable.
      const cols = nowOf(id, 'cols'), cells = Array.isArray(p.c) ? p.c : [], root = el.closest('.pts') || el;
      const fields = [{ key: 'h', label: A('pointHead'), value: p.h || '' }, { key: 't', label: A('pointText'), value: p.t || '', multi: true }]
        .concat(p.tag !== undefined ? [{ key: 'tag', label: A('pointTag'), value: p.tag || '' }] : [])
        .concat(cells.map((c, k) => ({ key: 'c' + k, label: (Array.isArray(cols) && cols[k + 1]) || A('pointCell') + ' ' + (k + 1), value: c || '', multi: 2 })));
      (el.querySelector('[data-pen]') || (el.tagName === 'TR' ? el.firstElementChild : el)).append(pen(() => {
        sec.querySelectorAll('.ad-slot, .ad-form.for-pt').forEach((x) => x.remove());
        const slot = h('div', { class: 'ad-slot' }); root.after(slot);
        editFields(slot, fields, (v) => {
          const cp = JSON.parse(JSON.stringify(nowOf(id, 'points'))); cp[i].h = v.h; cp[i].t = v.t; if (v.tag !== undefined) cp[i].tag = v.tag; cells.forEach((c, k) => { cp[i].c[k] = v['c' + k]; }); setText(id, 'points', cp); done();
        });
        const form = root.nextElementSibling; if (form) { form.classList.add('for-pt'); form.scrollIntoView({ block: 'nearest' }); }
      }));
    });
    if (modified(slide)) head && head.after(h('button', { type: 'button', class: 'btn sm ghost ad-revert', onclick: () => {
      if (!confirm(A('revertAsk'))) return; const l = curLang(), pre = 'deck.' + id + '.';
      if (OV.text[l]) { Object.keys(OV.text[l]).filter((x) => x.startsWith(pre)).forEach((x) => delete OV.text[l][x]); if (!Object.keys(OV.text[l]).length) delete OV.text[l]; }
      if (OV.cues[l]) { delete OV.cues[l][id]; if (!Object.keys(OV.cues[l]).length) delete OV.cues[l]; }
      mark('revert:' + l + ':' + id); done();
    } }, icon('x'), A('revert')));
  }

  /** The chapter's own title block (it comes from the chapter slide, not from a section). */
  function chapter(body, banner, ctx) {
    if (!banner) return;
    const head = body.querySelector('.ch-head'), id = banner.id; if (!head) return;
    const field = (key, label, multi) => { const v = nowOf(id, key); return { key, label, multi, value: typeof v === 'string' ? v : '' }; };
    const h1 = head.querySelector('h1');
    h1.append(' ', pen(() => editFields(head, [field('kicker', A('fKicker')), field('title', A('fTitle')), field('lead', A('fLead'), true)], (vals) => {
      Object.keys(vals).forEach((k) => { if (vals[k] !== (nowOf(id, k) || '')) setText(id, k, vals[k]); });
      if (PF.shell) PF.shell.refresh(); ctx.reopen();
    })));
  }

  // ------------------------------------------------------------------ top bar and the "Author tools" page
  function top() {
    document.title = PF.t('common.siteTitle') + ' · ' + A('mode');
    const b = h('span', { class: 'ad-badge' }); setTimeout(badge, 0);
    const label = !FS ? A('save') : dir ? A('saveNow') : kept ? A('allow') : A('connect');
    return [h('span', { class: 'ad-mode', title: A('mode') }, icon('edit'), h('span', null, A('mode'))), b, h('button', { type: 'button', class: 'btn sm primary ad-save', title: label, 'aria-label': label, onclick: save }, icon(!FS ? 'download' : dir ? 'check' : 'folder'), h('span', null, label))];
  }
  function fillReport(force) {
    if (!reportEl || (!force && !reportEl.isConnected)) return;
    reportEl.replaceChildren(...(report.length ? [h('b', null, A('report')), h('ul', null, report.slice(0, 24).map((r) => h('li', null, r)), report.length > 24 ? h('li', null, A('repMore', { n: report.length - 24 })) : null)] : []));
  }
  /** The "Site folder" card: where the changes go, and the one button that connects or saves. */
  function fillFolder(force) {
    if (!folderEl || (!force && !folderEl.isConnected)) return;
    const name = (dir || kept || {}).name || '', b = (cls, ico, label, fn) => h('button', { type: 'button', class: cls, onclick: fn }, ico ? icon(ico) : null, label);
    folderEl.replaceChildren(
      h('p', { class: ['ad-hint', dir ? 'ok' : ''] }, !FS ? A('folderNo') : SRV ? A('folderSrv') : dir ? A('folderOk', { name }) : kept ? A('folderAsk', { name }) : A('folderNone')),
      h('div', { class: 'btn-row' },
        FS && !dir && !SRV ? b('btn primary', 'folder', kept ? A('allow') : A('connect'), () => connect()) : null,
        FS && dir ? b('btn primary', 'check', A('saveNow'), save) : null,
        FS && !SRV && (dir || kept) ? b('btn sm ghost', null, A('change'), () => connect(true)) : null,
        h('span', { class: 'ad-badge' })),
      h('div', { class: 'btn-row' }, b(FS ? 'btn sm' : 'btn primary', 'download', A('save'), saveZip)),
      h('p', { class: 'ad-hint' }, A('zipHint')));
    badge();
  }
  function toolsPage() {
    const input = (accept, folder) => { const i = h('input', { type: 'file', accept: accept || null, multiple: true, hidden: true }); if (folder) { i.setAttribute('webkitdirectory', ''); i.setAttribute('directory', ''); } i.addEventListener('change', () => { if (i.files.length) fromFiles(i.files); i.value = ''; }); return i; };
    const subIn = input('.vtt,.srt,.csv,text/vtt,text/csv'), voiceIn = input('audio/*,.zip'), dirIn = input('', true);
    const fmtSel = h('select', { 'aria-label': PF.t('deck.ui.subFormat') }, ['vtt', 'srt', 'csv', 'md'].map((f) => h('option', { value: f, selected: PF.io.format() === f ? true : null }, f === 'md' ? A('fmtScript') : f.toUpperCase())));
    const scopeSel = h('select', { 'aria-label': A('subDownload') }, h('option', { value: 'all' }, A('scopeAll')), h('option', { value: 'novoice' }, A('scopeNoVoice')));
    reportEl = h('div', { class: 'ad-report' }); folderEl = h('div');
    const card = (title, ...kids) => h('section', { class: 'set-card' }, h('h2', null, title), ...kids);
    const el = h('article', { class: 'page ad-tools' },
      h('header', { class: 'ch-head' }, h('h1', null, A('tools')), h('p', { class: 'lead' }, A('toolsIntro'))),
      card(A('folder'), folderEl),
      card(A('dropTitle'), h('div', { class: 'ad-drop', 'data-over': A('dropOver') }, icon('upload'), h('small', null, A('dropHint'))), reportEl),
      card(A('subs'), h('div', { class: 'btn-row' }, scopeSel, fmtSel, h('button', { type: 'button', class: 'btn sm', onclick: () => downloadSubs(fmtSel.value, null, scopeSel.value === 'novoice') }, icon('download'), A('subDownload')), h('button', { type: 'button', class: 'btn sm', onclick: () => subIn.click() }, icon('upload'), A('subUpload')), subIn), h('p', { class: 'ad-hint' }, A('subHint'))),
      card(A('voice'), h('div', { class: 'btn-row' }, h('button', { type: 'button', class: 'btn sm', onclick: () => voiceIn.click() }, icon('upload'), A('bulkVoice')), h('button', { type: 'button', class: 'btn sm', onclick: () => dirIn.click() }, icon('upload'), A('bulkFolder')), voiceIn, dirIn), h('p', { class: 'ad-hint' }, A('bulkHint') + ' ' + A('clipsAt'))),
      card(A('deliver'), h('p', { class: 'ad-hint' }, A('deliverHelp')), h('p', { class: 'ad-hint' }, A('ver')), h('p', { class: 'ad-hint ai' }, A('aiNote'))));
    fillFolder(true); fillReport(true); setTimeout(badge, 0);
    return el;
  }
  PF.ext = PF.ext || {};
  // The layout gallery: every layout drawn with sample data. Only here, for whoever maintains the site; index.html never links it.
  PF.ext.pages = Object.assign(PF.ext.pages || {}, { author: toolsPage }, PF.deckLayouts ? { layouts: () => PF.deckLayouts.gallery() } : {});
  PF.ext.nav = (PF.ext.nav || []).concat([{ page: 'author', label: () => A('tools'), icon: 'edit' }], PF.deckLayouts ? [{ page: 'layouts', label: () => A('layouts'), icon: 'layers' }] : []);
  PF.ext.top = top;

  // dropping files anywhere on the page: a full-page cue while dragging, then everything goes through drop()
  const hasFiles = (e) => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
  let depth = 0;
  document.addEventListener('dragenter', (e) => { if (hasFiles(e)) { depth++; document.body.classList.add('dragging'); } });
  document.addEventListener('dragleave', (e) => { if (hasFiles(e) && --depth <= 0) { depth = 0; document.body.classList.remove('dragging'); } });
  document.addEventListener('dragover', (e) => { if (hasFiles(e)) e.preventDefault(); });
  document.addEventListener('drop', (e) => { if (!hasFiles(e)) return; e.preventDefault(); depth = 0; document.body.classList.remove('dragging'); dropped(e.dataTransfer).then((items) => drop(items, null)); });

  PF.admin = { paragraph, afterFill, section, chapter, plan, save, saveZip, saveFolder, useFolder, drop, fromFiles, state, langOf, downloadSubs, UI, refreshAll, setText, cueList, cuesTouched };
})();
