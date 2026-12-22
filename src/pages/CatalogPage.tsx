import { DeviceCard } from "@/features/catalog/components/DeviceCard";
import { useDevices, useModelAvailability } from "@/features/catalog/hooks/useDevices";

export function CatalogPage() {
    const { data: devices, isPending, isLoadingError, isRefetchError } = useDevices();
    const availability = useModelAvailability();
    const hasDevices = Boolean(devices?.length);

    return (
        <main className="mx-auto max-w-5xl px-6 py-12 sm:py-16">
            <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
                Devices catalog
            </h1>
            <p className="mt-3 text-muted-foreground">Browse devices</p>
            {isLoadingError && <p role="alert">Could not load devices.</p>}
            {isRefetchError && <p role="alert">Could not refresh devices.</p>}
            {isPending && <p role="status">Loading devices…</p>}
            {!isRefetchError && devices?.length === 0 && (
                <p role="status">No devices found.</p>
            )}
            {hasDevices && availability.isPending && (
                <p role="status">Loading availability…</p>
            )}
            {hasDevices && availability.isLoadingError && (
                <p role="alert">Could not load availability.</p>
            )}
            {hasDevices && availability.isRefetchError && (
                <p role="alert">Could not refresh availability. Counts may be outdated.</p>
            )}
            <ul role="list" className="mt-8 grid gap-4 sm:grid-cols-2">
                {devices?.map((device) => (
                    <li key={device.id}>
                        <DeviceCard
                            device={device}
                            availableCount={availability.data?.get(device.id)}
                            loadingAvailability={availability.isPending}
                        />
                    </li>
                ))}
            </ul>
        </main>
    );
}
