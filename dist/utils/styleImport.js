export function addStyle(linkId, path) {
    if (!document.getElementById(linkId)) {
        const link = document.createElement('link');
        link.id = linkId;
        link.href = path;
        document.head.appendChild(link);
    }
}
