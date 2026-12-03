export function addStyle(linkId: string, path: string) {
    if (!document.getElementById(linkId)) {
        const link = document.createElement('link');
        link.id = linkId;
        link.rel = 'stylesheet';
        link.href = path;
        document.head.appendChild(link);
    }
}