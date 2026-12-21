export type Device = {
    id: string;
    name: string;
    category: string;
    specifications: {
        memory_gb?: number;
        storage_gb?: number;
        storage_type?: string;
    };
};
