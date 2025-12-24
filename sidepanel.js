document.addEventListener('DOMContentLoaded', async () => {
    const searchBtn = document.getElementById('searchBtn');
    const topicIdInput = document.getElementById('topicId');
    const startPageInput = document.getElementById('startPage');
    const endPageInput = document.getElementById('endPage');
    const keywordInput = document.getElementById('keyword');
    const statusDiv = document.getElementById('status');
    const resultsList = document.getElementById('results');

    // 保存された値を読み込んで初期値として設定
    try {
        const stored = await chrome.storage.local.get(['topicId', 'startPage', 'endPage']);
        if (stored.topicId) {
            topicIdInput.value = stored.topicId;
        }
        if (stored.startPage) {
            startPageInput.value = stored.startPage;
        }
        if (stored.endPage) {
            endPageInput.value = stored.endPage;
        }
    } catch (error) {
        console.error('保存された値を読み込めませんでした:', error);
    }

    searchBtn.addEventListener('click', async () => {
        const topicId = topicIdInput.value.trim();
        const startPage = parseInt(startPageInput.value, 10);
        const endPage = parseInt(endPageInput.value, 10);
        const keyword = keywordInput.value.trim();

        if (!topicId || !keyword || isNaN(startPage) || isNaN(endPage)) {
            statusDiv.textContent = 'すべてのフィールドを正しく入力してください。';
            return;
        }

        // IDからベースURLを構築
        const baseUrl = `https://7th.pne.jp/communityTopic/${topicId}?page=`;

        if (startPage > endPage) {
            statusDiv.textContent = '開始ページは終了ページより大きくできません。';
            return;
        }

        // 値をChromeストレージに保存
        try {
            await chrome.storage.local.set({
                topicId: topicId,
                startPage: startPage,
                endPage: endPage
            });
        } catch (error) {
            console.error('値を保存できませんでした:', error);
        }

        // Reset UI
        resultsList.innerHTML = '';
        searchBtn.disabled = true;

        let foundCount = 0;

        for (let i = startPage; i <= endPage; i++) {
            const currentUrl = baseUrl + i;
            statusDiv.textContent = `ページ ${i} / ${endPage} をスキャン中...`;

            try {
                const response = await fetch(currentUrl);
                if (!response.ok) {
                    console.error(`Failed to fetch ${currentUrl}: ${response.status}`);
                    continue;
                }

                const text = await response.text();
                const parser = new DOMParser();
                const doc = parser.parseFromString(text, 'text/html');

                // Simple keyword check in body text
                // For more complex matching (RegEx), we could enhance this.
                // Using includes provided case-sensitive search.
                // Let's make it case-insensitive for better UX usually, but user asked for keyword search.
                // We'll stick to case-sensitive unless specified, or simple includes.
                // Better: includes is safer for basic implementation.

                const bodyText = doc.body.innerText;
                let searchIndex = 0;
                let pageFoundCount = 0;

                // ページ内のすべてのキーワード出現箇所を検索
                while (true) {
                    const index = bodyText.indexOf(keyword, searchIndex);
                    if (index === -1) break;

                    pageFoundCount++;
                    foundCount++;
                    const start = Math.max(0, index - 30);
                    const end = Math.min(bodyText.length, index + keyword.length + 30);
                    let snippet = bodyText.substring(start, end);

                    // Clean up newlines for better display
                    snippet = snippet.replace(/\s+/g, ' ');

                    addResult(currentUrl, `...${snippet}...`, false, keyword);

                    // 次の検索位置を更新
                    searchIndex = index + keyword.length;
                }

            } catch (error) {
                console.error(`Error fetching ${currentUrl}:`, error);
                // Likely CORS or network error
                addResult(currentUrl, `エラー: ${error.message} (URLにアクセスできますか？)`, true);
            }
        }

        statusDiv.textContent = `検索完了。${foundCount}ページで一致が見つかりました。`;
        searchBtn.disabled = false;
    });

    function addResult(url, message, isError = false, highlightKeyword = null) {
        const li = document.createElement('li');
        li.className = 'result-item';

        const link = document.createElement('a');
        link.href = url;
        link.target = '_blank';
        link.textContent = url;

        const msgSpan = document.createElement('div');

        if (highlightKeyword && !isError) {
            // Escape HTML in message first to prevent XSS issues (basic)
            const safeMessage = message.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
            // Highlight keyword
            const highlighted = safeMessage.replaceAll(highlightKeyword, `<span class="highlight">${highlightKeyword}</span>`);
            msgSpan.innerHTML = highlighted;
            msgSpan.style.color = 'black';
        } else {
            msgSpan.textContent = message;
            if (isError) msgSpan.style.color = 'red';
            else msgSpan.style.color = 'black';
        }

        li.appendChild(link);
        li.appendChild(msgSpan);
        resultsList.appendChild(li);
    }
});
