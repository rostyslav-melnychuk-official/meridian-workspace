import 'react-router';

// The app runs on <RouterProvider> (data mode), where `navigate()` returns a promise that settles
// when the navigation is done (react-router's documented augmentation).
declare module 'react-router' {
  interface NavigateFunction {
    (to: To, options?: NavigateOptions): Promise<void>;
    (delta: number): Promise<void>;
  }
}
