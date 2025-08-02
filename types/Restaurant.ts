interface Restaurant {
    id: string;
    name: string;
    description: string;
    address: {
        address: string;
        location: {
            latitude: number;
            longitude: number;
        };
        pincode: number;
    };
    rating: number;
    open: boolean;
    distance: number;
    categories: string[];
}

export default Restaurant;
