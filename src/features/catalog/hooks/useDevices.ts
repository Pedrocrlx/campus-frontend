import { useQuery } from "@tanstack/react-query";
import { listDevices, listModelAvailability } from "../services/catalog.service";

export function useDevices() {
    return useQuery({
        queryKey: ["catalog", "devices"],
        queryFn: ({ signal }) => listDevices(signal),
        retry: false,
    });
}

export function useModelAvailability() {
    return useQuery({
        queryKey: ["catalog", "availability"],
        queryFn: ({ signal }) => listModelAvailability(signal),
        retry: false,
    });
}
