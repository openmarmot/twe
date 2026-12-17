/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : a bank.
 */

//import built in modules

//import custom packages
import * as global_finance from "../engine/global_finance.js";

export class AIBank {
    name: string;
    currencies_accepted: any[];
    commodities_accepted: any[];
    factions_accepted: any[];
    exchange_markup: number;
    bank_internal_account: number;
    account_increment: number;
    accounts: Record<string, any>;
    // currency name -> amount the bank itself is holding
    currencies: Record<string, number>;

    constructor() {

        // unique bank name
        this.name = "";

        // list of currencies this bank will accept
        this.currencies_accepted = [];

        // list of commodities this bank will accept
        this.commodities_accepted = [];

        // factions with good relations
        this.factions_accepted = [];

        // markup on currency exchange
        this.exchange_markup = 0;

        // ------------

        // -- accounts --
        // the index for the account that the bank owns. normally 0
        this.bank_internal_account = 0;

        // unique account number for the bank. increments for each account
        this.account_increment = 0;
        // {account number : {'currency':amount}}
        this.accounts = {};

        // holdings, not exchange rates. global_finance.currencies is the rate
        // table (reichsmark, ruble, usd, and the rest). each starts at 0 so a
        // deposit can add to it and a withdrawl can see an empty till.
        this.currencies = {};
        const currency_names = Object.keys(global_finance.currencies);
        for (let i = 0; i < currency_names.length; i++) {
            this.currencies[currency_names[i]] = 0;
        }
    }

    //---------------------------------------------------------------------------
    create_account(): number {
        // creates a new account. returns the account number
        this.account_increment += 1;
        this.accounts[this.account_increment] = {};
        return this.account_increment;
    }

    //---------------------------------------------------------------------------
    deposit(account_number: any, currency_name: any, amount: any): any[] {
        // deposity currency to an account
        // return [Bool as to whether it was accepted,'Flavor Text']


        // check that the account number exists
        if (!(account_number in this.accounts)) {
            return [false, "This account does not exist"];
        }

        // check that we are accepting the currency
        if (this.currencies_accepted.indexOf(currency_name) === -1) {
            return [false, "This currency is not accepted"];
        }

        // got this far so it is accepted

        // add amount to this currency only. other currencies on the account stay.
        if (!(currency_name in this.accounts[account_number])) {
            this.accounts[account_number][currency_name] = 0;
        }
        this.accounts[account_number][currency_name] += amount;

        // add amount to the banks real holdings
        if (!(currency_name in this.currencies)) {
            this.currencies[currency_name] = 0;
        }
        this.currencies[currency_name] += amount;

        return [true, "Deposit Accepted"];
    }


    //---------------------------------------------------------------------------
    update(): void {
        //  overrides base update
    }

    //---------------------------------------------------------------------------

    //---------------------------------------------------------------------------
    withdrawl(account_number: any, currency_name: any, amount: any): any[] {
        // withdraw currency from an account
        // return [Bool as to whether it was accepted,'Flavor Text']

        // check that the account number exists
        if (!(account_number in this.accounts)) {
            return [false, "This account does not exist"];
        }

        // check that the account has the currency and at least the amount requested
        if (!(currency_name in this.accounts[account_number])) {
            return [false, "This account does not hold this currency"];
        }

        // check that there is enough currency in the account
        if (this.accounts[account_number][currency_name] < amount) {
            return [false, "The account has insufficient funds"];
        }

        // check that the bank itself has the funds.
        // a currency that was deposited is present, at least at 0.
        const on_hand = (currency_name in this.currencies) ? this.currencies[currency_name] : 0;
        if (on_hand < amount) {
            return [false, "The bank is low on funds at the moment, and is limiting withdrawls."];
        }

        // got past all the checks, so withdraw the amount
        this.accounts[account_number][currency_name] -= amount;
        this.currencies[currency_name] -= amount;
        return [true, "The withdrawl has completed"];
    }
}
