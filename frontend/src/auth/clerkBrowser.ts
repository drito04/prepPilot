type AuthWidgetOptions = {
  routing: 'hash';
  signInUrl: string;
  signUpUrl: string;
  forceRedirectUrl: string;
  appearance: {
    variables: Record<string, string>;
    elements: Record<string, string>;
  };
};

interface ClerkSession {
  id: string;
  getToken(): Promise<string | null>;
}

interface ClerkResources {
  session?: ClerkSession | null;
  user?: { updatedAt?: Date | null } | null;
}

export interface ClerkBrowser {
  session?: ClerkSession | null;
  load(options: { ui: { ClerkUI: unknown }; signInUrl: string; signUpUrl: string }): Promise<void>;
  addListener(listener: (resources: ClerkResources) => void): () => void;
  signOut(options?: { redirectUrl: string }): Promise<void>;
  mountSignIn(element: HTMLElement, options: AuthWidgetOptions): void;
  unmountSignIn(element: HTMLElement): void;
  mountSignUp(element: HTMLElement, options: AuthWidgetOptions): void;
  unmountSignUp(element: HTMLElement): void;
  mountUserButton(element: HTMLElement, options: { afterSignOutUrl: string }): void;
  unmountUserButton(element: HTMLElement): void;
}

const browser = window as Window & { Clerk?: ClerkBrowser; __internal_ClerkUICtor?: unknown };
let initialization: Promise<ClerkBrowser> | undefined;

function addScript(url: string, publishableKey?: string) {
  return new Promise<void>((resolve, reject) => {
    const element = document.createElement('script');
    element.src = url;
    element.crossOrigin = 'anonymous';
    if (publishableKey) element.dataset.clerkPublishableKey = publishableKey;
    const timer = window.setTimeout(() => {
      element.remove();
      reject(new Error('Clerk did not load. Check your internet connection and reload.'));
    }, 12000);
    element.onload = () => { window.clearTimeout(timer); resolve(); };
    element.onerror = () => {
      window.clearTimeout(timer);
      element.remove();
      reject(new Error('Clerk could not load. Check your internet connection and reload.'));
    };
    document.head.append(element);
  });
}

async function initialize(publishableKey: string) {
  const payload = /^pk_(?:test|live)_([A-Za-z0-9+/_=-]+)$/.exec(publishableKey)?.[1];
  const frontendApi = payload ? atob(payload.replace(/-/g, '+').replace(/_/g, '/')) : '';
  if (!/^(?:[\w-]+\.)+[A-Za-z]{2,}\$$/.test(frontendApi)) {
    throw new Error('The Clerk publishable key is invalid.');
  }
  const host = 'https://' + frontendApi.slice(0, -1);
  if (!browser.__internal_ClerkUICtor) await addScript(host + '/npm/@clerk/ui@1/dist/ui.browser.js');
  if (!browser.Clerk) await addScript(host + '/npm/@clerk/clerk-js@6/dist/clerk.browser.js', publishableKey);
  if (!browser.Clerk || !browser.__internal_ClerkUICtor) throw new Error('Clerk could not initialize.');
  await browser.Clerk.load({
    ui: { ClerkUI: browser.__internal_ClerkUICtor },
    signInUrl: '/login',
    signUpUrl: '/register',
  });
  return browser.Clerk;
}

export function loadClerk(publishableKey: string) {
  initialization ??= initialize(publishableKey).catch((error: unknown) => {
    initialization = undefined;
    throw error;
  });
  return initialization;
}
