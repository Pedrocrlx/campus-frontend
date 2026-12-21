import { CatalogPage } from "@/pages/CatalogPage";

export default function App() {
    return (
        <>
            <header className="border-b bg-card">
                <div className="mx-auto flex max-w-5xl items-center gap-3 px-6 py-4">
                    <span
                        className="grid size-9 place-items-center rounded-lg bg-primary text-xs font-bold text-primary-foreground"
                        aria-hidden="true"
                    >
                        IT
                    </span>
                    <span className="font-semibold">Campus IT</span>
                </div>
            </header>
            <CatalogPage />
        </>
    );
}
