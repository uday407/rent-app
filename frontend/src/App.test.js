import { render, screen } from '@testing-library/react';
import App from './App';

jest.mock('react-router-dom', () => ({
  __esModule: true,
  BrowserRouter: ({ children }) => <div>{children}</div>,
  Routes: ({ children }) => <div>{children}</div>,
  Route: ({ element }) => element || null,
  Navigate: () => null,
  Link: ({ children, to }) => <a href={to}>{children}</a>,
  useNavigate: () => jest.fn(),
  useLocation: () => ({ pathname: '/' }),
}), { virtual: true });

jest.mock('./services/api', () => ({
  __esModule: true,
  API_ORIGIN: 'http://localhost:8080',
  resolveMediaUrl: (u) => u || '',
  authAPI: { register: jest.fn(), login: jest.fn() },
  profileAPI: { getMe: jest.fn(), updateMe: jest.fn() },
  paymentGatewayAPI: { getConfig: jest.fn(), createOrder: jest.fn(), verify: jest.fn(), myHistory: jest.fn(), landlordHistory: jest.fn() },
  aiAPI: {
    smartSearch: jest.fn(() => Promise.resolve({ data: { results: [], aiSummary: '', engine: 'SMART_LOCAL_AI' } })),
    rentEstimate: jest.fn(),
    triageMaintenance: jest.fn(),
    roommateInsight: jest.fn(),
    chat: jest.fn(),
    compareProperties: jest.fn(),
  },
  propertyAPI: { search: jest.fn(() => Promise.resolve({ data: [] })) },
  roomBedAPI: {},
  bookingAPI: {},
  financeAPI: {},
  roommateAPI: {},
  maintenanceAPI: {},
  operationsAPI: { unreadCount: jest.fn(() => Promise.resolve({ data: { count: 0 } })) },
  adminAPI: {},
  default: {},
}));

test('renders Roommate Match public marketplace and login routes', async () => {
  render(<App />);
  const headings = await screen.findAllByText(/Roommate Match/i);
  expect(headings.length).toBeGreaterThan(0);
});
