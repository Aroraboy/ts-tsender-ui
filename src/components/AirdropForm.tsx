"use client";

import { InputField } from "@/components/ui/InputField"
import { useMemo, useState } from "react"
import {chainsToTSender, tsenderAbi, erc20Abi} from "@/constants"
import { useAccount, useChainId, useConfig, useWriteContract } from 'wagmi'
import { readContract, waitForTransactionReceipt } from "@wagmi/core"
import { calculateTotal } from "@/utils/calculateTotal"

export default function AirdropForm() {
    
    const [tokenAddress, setTokenAddress] = useState("")
    const [recipients, setRecipients] = useState("")
    const [amounts, setAmounts] = useState("")
    const chainId = useChainId()
    const config = useConfig()
    const account = useAccount()
    const total: number = useMemo(() => calculateTotal(amounts), [amounts])
    const {data: hash, isPending, writeContractAsync } = useWriteContract()

    function isValidAddress(address: string | undefined): boolean {
        return !!address && /^0x[a-fA-F0-9]{40}$/.test(address)
    }

    async function getApprovedAmount(tsenderAddress: string | null): Promise<number> {
        if (!tsenderAddress) {
            alert("No TSender address found, please use a supported chain")
            return 0
        }
        if (!isValidAddress(tokenAddress)) {
            alert("Token address is invalid or empty. Please enter a valid ERC-20 contract address.")
            return 0
        }
        if (!isValidAddress(account.address)) {
            alert("Wallet address is invalid or not connected.")
            return 0
        }
        try {
            const response = await readContract(config, {
                abi: erc20Abi,
                address: tokenAddress as `0x${string}`,
                functionName: "allowance",
                args: [account.address, tsenderAddress as `0x${string}`],
            })

            return response as number
        } catch (error: any) {
            alert("Error reading allowance. Make sure the token address is a valid ERC-20 contract and supports 'allowance'.")
            return 0
        }
    }
    async function handleSubmit() {
        const tSenderAddress = chainsToTSender[chainId]["tsender"]
        const approvedAmount = await getApprovedAmount(tSenderAddress)
        
        if (approvedAmount < total) {
            const approvalHash = await writeContractAsync({
                abi: erc20Abi,
                address: tokenAddress as `0x${string}`,
                functionName: "approve",
                args: [tSenderAddress as `0x${string}`, BigInt(total)],
            })
            const approvalReceipt = await waitForTransactionReceipt(config, {
                hash: approvalHash
            })
            console.log("Approval Confirmed", approvalReceipt)

            await writeContractAsync({
                abi: tsenderAbi,
                address: tSenderAddress as '0x$string',
                functionName: "airdropERC20",
                args: [
                    tokenAddress,
                    // Comma or new line separated
                    recipients.split(/[,\n]+/).map(addr => addr.trim()).filter(addr => addr !== ''),
                    amounts.split(/[,\n]+/).map(amt => amt.trim()).filter(amt => amt !== ''),
                    BigInt(total),
                ],
                
            })

        }else {
            await writeContractAsync({
                abi: tsenderAbi,
                address: tSenderAddress as '0x$string',
                functionName: "airdropERC20",
                args: [
                    tokenAddress,
                    // Comma or new line separated
                    recipients.split(/[,\n]+/).map(addr => addr.trim()).filter(addr => addr !== ''),
                    amounts.split(/[,\n]+/).map(amt => amt.trim()).filter(amt => amt !== ''),
                    BigInt(total),
                ],
                
            })
        }
    }

    return (
        <div>
           <InputField
               label="Token Address"
               placeholder="0x"
               value={tokenAddress}
               onChange={e => setTokenAddress(e.target.value)}
           />
           <InputField
               label="Recipients"
               placeholder="0x123,0x1234"
               value={recipients}
               onChange={e => setRecipients(e.target.value)}
               large={true}
           />
           <InputField
               label="Amount"
               placeholder="100,200,300..."
               value={amounts}
               onChange={e => setAmounts(e.target.value)}
               large={true}
           />
           <button onClick={handleSubmit}>
               Send tokens
           </button>
        </div>
    )
}