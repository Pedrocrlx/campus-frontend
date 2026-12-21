export async function requestJson<T>(
    url: string,
    parse: (value: unknown) => T,
    options: RequestInit = {},
): Promise<T> {
    const headers = new Headers(options.headers);
    if (!headers.has("Accept")) {
        headers.set("Accept", "application/json");
    }

    const response = await fetch(url, { ...options, headers });
    if (!response.ok) {
        throw new Error(`HTTP error: ${response.status}`);
    }

    const body: unknown = await response.json();
    return parse(body);
}
