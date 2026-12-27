"use client";
import { Word, saveLanguage } from "../lib/language";
import { api, Form, Link, useData, choose, Read } from "./ui";
import { useEffect } from "react";
import { useAppDispatch, useAppSelector } from "../lib/hooks";
import { fetchCustomer, saveCustomer } from "../lib/features/customer/customerSlice";

export default function CustomerProfile({ customer }: { customer: boolean }) {
  const dispatch=useAppDispatch();
  const p=useAppSelector((state)=>state.customer);
  useEffect(()=>{if(customer)dispatch(fetchCustomer());},[dispatch,customer]);
  const create=!p.loading&&p.profile===undefined;

  return (
    <div className="screen-profile">
      <Read path="users/me">
        {({ user }, refresh) => (
          <section className="card stack profile-section">
            <h2 className="h3">{user.email}</h2>
            <Form
              fields={[
                "full_name",
                "phone:tel",
                choose("preferred_language", ["en", "ur"]),
              ]}
              initial={user}
              submit="Save profile"
              run={async (v) => {
                await api("users/me", "PUT", v);
                if (v.preferred_language && v.preferred_language !== user.preferred_language)
                  return saveLanguage(v.preferred_language === "ur");
                refresh();
              }}
            />
          </section>
        )}
      </Read>
      {customer &&
        (p.loading ? null : (
          <section className="card stack profile-section garage-profile">
            <h2 className="h3"><Word>Garage profile</Word></h2>
            <Form
              fields={["address?", "city?"]}
              initial={p.profile}
              submit={create ? "Activate garage" : "Save address"}
              run={async (v) => {
                await dispatch(saveCustomer({create,payload:v})).unwrap();
                dispatch(fetchCustomer());
              }}
            />
            <Link to="garage">My garage</Link>
          </section>
        ))}
    </div>
  );
}
