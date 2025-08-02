import { Client, Storage } from 'react-native-appwrite';

const client: Client = new Client();

client
    .setEndpoint('https://fra.cloud.appwrite.io/v1')
    .setProject('684c38d1000b0cf73531')
    .setPlatform('in.tap2deliver.restaurant')

const storage: Storage = new Storage(client);

export default client;

export { storage };

