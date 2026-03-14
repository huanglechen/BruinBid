// jest-dom adds custom jest matchers for asserting on DOM nodes.
// allows you to do things like:
// expect(element).toHaveTextContent(/react/i)
// learn more: https://github.com/testing-library/jest-dom
import '@testing-library/jest-dom';

const paramsState = {};
const setParams = (next) => {
  Object.keys(paramsState).forEach((key) => delete paramsState[key]);
  Object.assign(paramsState, next);
};

jest.mock('react-router-dom', () => {
  const React = require('react');

  const PassThrough = ({ children }) => <>{children}</>;

  const Route = ({ element = null }) => element;

  return {
    BrowserRouter: PassThrough,
    MemoryRouter: PassThrough,
    Routes: PassThrough,
    Route,
    Link: ({ children, ...props }) => (
      <a {...props} href={props.to || props.href}>
        {children}
      </a>
    ),
    useNavigate: () => () => {},
    useParams: () => ({ ...paramsState }),
    __setMockParams: setParams,
    Navigate: () => null,
  };
}, { virtual: true });
