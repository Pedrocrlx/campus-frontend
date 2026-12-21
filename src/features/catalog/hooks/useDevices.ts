import { useQuery } from "@tanstack/react-query";
import { listDevices } from "../services/catalog.service";

export function useDevices() {
    return useQuery({
        queryKey: ["catalog", "devices"],
        queryFn: ({ signal }) => listDevices(signal),
        retry: false,
    });
}
