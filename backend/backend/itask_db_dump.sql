--
-- PostgreSQL database dump
--

\restrict 89CNaL95YAnIxr7dIrg2ElIbhZRNZIhZdAycZiOtpcan3aZx2ZIyu78xC2nL1bC

-- Dumped from database version 18.6
-- Dumped by pg_dump version 18.6

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: user_itask_role; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_itask_role (
    user_id character varying(255) NOT NULL,
    role character varying(50) NOT NULL
);


--
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    user_id character varying(255) NOT NULL
);


--
-- Data for Name: user_itask_role; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.user_itask_role (user_id, role) FROM stdin;
someswar@biztab.ai	reviewer
someswar@biztab.ai	owner
suchith@gmail.com	reviewer
vikas@gmail.com	contributor
sadhvika@gmail.com	owner
sam@gmail.com	reviewer
sam@gmail.com	owner
someswar@biztab.ai	contributor
\.


--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.users (user_id) FROM stdin;
someswar@biztab.ai
suchith@gmail.com
vikas@gmail.com
sadhvika@gmail.com
sam@gmail.com
\.


--
-- Name: user_itask_role uq_user_role; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_itask_role
    ADD CONSTRAINT uq_user_role PRIMARY KEY (user_id, role);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (user_id);


--
-- Name: user_itask_role user_itask_role_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_itask_role
    ADD CONSTRAINT user_itask_role_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(user_id) ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--

\unrestrict 89CNaL95YAnIxr7dIrg2ElIbhZRNZIhZdAycZiOtpcan3aZx2ZIyu78xC2nL1bC

