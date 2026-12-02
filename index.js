import { AppRegistry, Platform } from 'react-native';
import { registerRootComponent } from 'expo';
import './src/backgroundTask';
import { handleNotification } from './src/capture/capture';
import App from './App';

// Bank notifications forwarded by the native listener (modules/payment-listener).
if (Platform.OS === 'android') {
  AppRegistry.registerHeadlessTask('PaymentNotification', () => async (data) => {
    await handleNotification(data);
  });
}

registerRootComponent(App);
