import type { Device } from "../types/Device";
import { Card, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";

function getDeviceDetails(specifications: Device["specifications"]): string {
    const { memory_gb, storage_gb, storage_type } = specifications;
    const details: string[] = [];

    if (memory_gb !== undefined) {
        details.push(`${memory_gb} GB RAM`);
    }
    if (storage_gb !== undefined) {
        const storage = `${storage_gb} GB`;
        details.push(storage_type !== undefined ? `${storage} ${storage_type}` : storage);
    }

    return details.join(" · ");
}

type DeviceCardProps = {
    device: Device;
    availableCount: number | undefined;
    loadingAvailability: boolean;
};

export function DeviceCard({ device, availableCount, loadingAvailability }: DeviceCardProps) {
    const details = getDeviceDetails(device.specifications);

    return (
        <Card className="h-full">
            <CardHeader>
                <span className="w-fit rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
                    {device.category}
                </span>
                <CardTitle>{device.name}</CardTitle>
                {details && (
                    <CardDescription>{details}</CardDescription>
                )}
                {!loadingAvailability && (
                    <p className="text-sm font-medium">
                        {availableCount === undefined
                            ? "Availability unknown"
                            : `Available: ${availableCount}`}
                    </p>
                )}
            </CardHeader>
        </Card>
    );
}
