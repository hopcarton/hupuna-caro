// Popup script
document.getElementById('openGameBtn').addEventListener('click', () => {
    chrome.tabs.create({
        url: chrome.runtime.getURL('game/index.html')
    });
});
