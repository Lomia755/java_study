package com.exception;

public class test2 {
    public static void main(String[] args) {
        new test2().test(1,0);
}

    public void test(int a,int b){
        if(b==0){
            throw new ArithmeticException();
        }
    }}
