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

export function DeviceCard({ device }: { device: Device }) {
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
            </CardHeader>
        </Card>
    );
}
