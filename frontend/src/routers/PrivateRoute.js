import React from "react";
import { Redirect, Route } from "react-router";
import { useSelector } from "react-redux";
import { selectIsAuthenticated } from "../store/slices/authSlice";

const PrivateRoute = ({ component: Component, ...rest }) => {
  const isAuthenticated = useSelector(selectIsAuthenticated);
  
  return (
    <Route {...rest}>
      {isAuthenticated ? <Component /> : <Redirect to="/login" />}
    </Route>
  );
};

export default PrivateRoute;
